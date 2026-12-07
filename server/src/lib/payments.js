import { one, q, tx, audit, notify } from '../db.js';
import { ApiError, bad, notFound } from './http.js';

export async function createPayment({ userId, companyId, kind, amount, currency = 'USD', provider = 'manual', meta = {} }) {
  const prefix = { subscription: 'SUB', ad: 'AD', marketplace: 'MK', addon: 'ADD', verification: 'VER' }[kind] || 'PAY';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    try {
      return await one(
        `INSERT INTO payments (user_id, company_id, kind, reference, amount, currency, provider, meta)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [userId, companyId || null, kind, reference, Math.round(Number(amount) * 100) / 100, currency, provider, JSON.stringify(meta)]
      );
    } catch (err) {
      if (err.code !== '23505') throw err;
    }
  }
  throw new Error('Could not allocate a unique payment reference.');
}

export async function verifyPayment(paymentId, adminUserId) {
  return tx(async (client) => {
    const { rows } = await client.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [paymentId]);
    const payment = rows[0];
    if (!payment) throw notFound('Payment not found.');
    if (payment.status !== 'pending') throw bad(`This payment is already ${payment.status}.`);

    await client.query(
      `UPDATE payments SET status = 'verified', verified_at = now(), verified_by = $1 WHERE id = $2`,
      [adminUserId, paymentId]
    );

    const meta = payment.meta || {};

    if (payment.kind === 'subscription' && meta.plan_code) {
      await client.query(
        "UPDATE subscriptions SET status = 'cancelled' WHERE company_id = $1 AND status = 'active'",
        [payment.company_id]
      );
      const interval = payment.cycle === 'yearly' ? '1 year' : '1 month';
      await client.query(
        `INSERT INTO subscriptions (company_id, plan_code, cycle, status, started_at, current_period_end)
         VALUES ($1,$2,$3,'active', now(), now() + $4::interval)`,
        [payment.company_id, meta.plan_code, meta.cycle || 'monthly', interval]
      );
      await notify(payment.user_id, 'billing', 'Subscription activated',
        `Your ${meta.plan_code} plan is now active.`, '/app/billing');
    }

    if (payment.kind === 'ad' && meta.campaign_id) {
      if (meta.renew) {
        await client.query(
          `UPDATE ad_campaigns
              SET status = 'active',
                  end_date = GREATEST(end_date, CURRENT_DATE) + $1::int,
                  expiry_notified_at = NULL
            WHERE id = $2`,
          [Number(meta.duration_days) || 30, meta.campaign_id]
        );
        await notify(payment.user_id, 'ads', 'Campaign renewed',
          'Your advertising payment is verified and the campaign has been extended.', '/app/ads');
      } else {
        await client.query(
          `UPDATE ad_campaigns SET status = 'pending_review' WHERE id = $1 AND status = 'pending_payment'`,
          [meta.campaign_id]
        );
        await notify(payment.user_id, 'ads', 'Payment verified — campaign in review',
          'Your advertisement payment is confirmed and the creative is now waiting for approval.', '/app/ads');
      }
    }

    if (payment.kind === 'marketplace' && meta.order_id) {
      await client.query(`UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'pending_payment'`, [meta.order_id]);
      const { rows: sellers } = await client.query(
        'SELECT DISTINCT seller_id FROM order_items WHERE order_id = $1',
        [meta.order_id]
      );
      for (const s of sellers) {
        await notify(s.seller_id, 'order', 'Order paid',
          'A marketplace order including your listing has been paid. Prepare it for delivery.', '/app/seller/orders');
      }
      await notify(payment.user_id, 'order', 'Payment verified',
        'Your marketplace payment is verified. The seller has been notified.', '/app/marketplace/orders');
    }

    if (payment.kind === 'addon' && payment.company_id) {
      const { rows: addonRows } = await client.query('SELECT * FROM addons WHERE code = $1', [meta.addon_code]);
      const addon = addonRows[0];
      if (addon) {
        const { rows: companyRows } = await client.query('SELECT extra_limits FROM companies WHERE id = $1 FOR UPDATE', [payment.company_id]);
        const limits = { ...(companyRows[0]?.extra_limits || {}) };
        for (const [key, value] of Object.entries(addon.grants || {})) {
          if (typeof value === 'number' && typeof limits[key] === 'number') limits[key] += value;
          else if (typeof value === 'number') limits[key] = value;
          else limits[key] = value;
        }
        await client.query('UPDATE companies SET extra_limits = $1 WHERE id = $2', [JSON.stringify(limits), payment.company_id]);
        await notify(payment.user_id, 'billing', 'Add-on activated', `${addon.name} is now active on your workspace.`, '/app/billing');
      }
    }

    await client.query(
      'INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta) VALUES ($1,$2,$3,$4,$5)',
      [adminUserId, 'payment_verify', 'payments', String(paymentId), JSON.stringify({ kind: payment.kind, amount: payment.amount })]
    );
    return { ...payment, status: 'verified' };
  });
}

export async function failPayment(paymentId, adminUserId, reason) {
  const payment = await one(
    `UPDATE payments SET status = 'failed', failure_reason = $1, verified_by = $2
      WHERE id = $3 AND status = 'pending' RETURNING *`,
    [reason ? String(reason).slice(0, 500) : 'Rejected by administrator', adminUserId, paymentId]
  );
  if (!payment) throw bad('Only pending payments can be rejected.');
  const meta = payment.meta || {};
  if (payment.kind === 'ad' && meta.campaign_id) {
    await q("UPDATE ad_campaigns SET status = 'pending_payment' WHERE id = $1", [meta.campaign_id]);
  }
  if (payment.kind === 'marketplace' && meta.order_id) {
    await q("UPDATE orders SET status = 'pending_payment' WHERE id = $1", [meta.order_id]);
  }
  await notify(payment.user_id, 'billing', 'Payment could not be verified', reason || 'Please check the payment details and try again.', '/app/billing');
  await audit(adminUserId, 'payment_reject', 'payments', paymentId, { reason });
  return payment;
}

export async function refundPayment(paymentId, adminUserId, reason) {
  const payment = await one('SELECT * FROM payments WHERE id = $1', [paymentId]);
  if (!payment) throw notFound();
  if (payment.status !== 'verified') throw bad('Only verified payments can be refunded.');
  const refund = await one(
    `INSERT INTO refunds (payment_id, amount, reason, status) VALUES ($1,$2,$3,'approved') RETURNING *`,
    [paymentId, payment.amount, reason ? String(reason).slice(0, 1000) : null]
  );
  await q("UPDATE payments SET status = 'refunded' WHERE id = $1", [paymentId]);
  const meta = payment.meta || {};
  if (payment.kind === 'marketplace' && meta.order_id) {
    await q("UPDATE orders SET status = 'refunded' WHERE id = $1", [meta.order_id]);
    await q('UPDATE refunds SET order_id = $1 WHERE id = $2', [meta.order_id, refund.id]);
  }
  await notify(payment.user_id, 'billing', 'Refund approved', reason || 'Your refund has been approved.', '/app/billing');
  await audit(adminUserId, 'payment_refund', 'payments', paymentId, { amount: payment.amount });
  return refund;
}

export function paymentError(err) {
  if (err instanceof ApiError) return err;
  return new ApiError(500, 'PAYMENT_ERROR', err.message);
}
