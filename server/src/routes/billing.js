import express from 'express';
import { q, one, audit } from '../db.js';
import { asyncH, bad, idParam, notFound, forbidden } from '../lib/http.js';
import { requireAuth, requireCompany } from '../lib/auth.js';
import { createPayment } from '../lib/payments.js';
import { planFor } from '../lib/entitlements.js';
import { stripeConfigured, createCheckoutSession, verifyStripeSignature } from '../services/stripe.js';
import { pool } from '../db.js';

const router = express.Router();

/* ------------------------------------------------------------------ */
/* Public catalogue                                                    */
/* ------------------------------------------------------------------ */

router.get('/plans', asyncH(async (_req, res) => {
  const rows = await q('SELECT * FROM plans WHERE is_public ORDER BY sort');
  res.json({ items: rows.rows });
}));

router.get('/addons', asyncH(async (_req, res) => {
  const rows = await q('SELECT * FROM addons ORDER BY sort');
  res.json({ items: rows.rows });
}));

router.get('/methods', asyncH(async (_req, res) => {
  const rows = await q("SELECT code, name, status, category FROM integration_settings WHERE category = 'payments' ORDER BY name");
  const merchant = await one("SELECT value FROM platform_settings WHERE key = 'payment_instructions'");
  res.json({
    items: rows.rows,
    instructions: merchant?.value || null,
    card_gateway_connected: stripeConfigured(),
  });
}));

/* ------------------------------------------------------------------ */
/* Subscription                                                        */
/* ------------------------------------------------------------------ */

router.get('/subscription', requireAuth, requireCompany, asyncH(async (req, res) => {
  const plan = await planFor(req.company.id);
  const payments = await q(
    `SELECT * FROM payments WHERE company_id = $1 AND kind IN ('subscription','addon') ORDER BY created_at DESC LIMIT 20`,
    [req.company.id]
  );
  res.json({ plan, payments: payments.rows });
}));

router.post('/subscribe', requireAuth, requireCompany, asyncH(async (req, res) => {
  if (!['owner', 'admin'].includes(req.company.member_role)) throw forbidden('Only workspace owners can change the plan.');
  const planCode = String(req.body.plan_code || '');
  const cycle = req.body.cycle === 'yearly' ? 'yearly' : 'monthly';
  const plan = await one('SELECT * FROM plans WHERE code = $1', [planCode]);
  if (!plan) throw bad('Choose a valid plan.');
  if (plan.custom_pricing) {
    throw bad('Enterprise pricing is arranged with our team. Create a support ticket and we will prepare a quote.');
  }
  if (planCode === 'free') {
    await q("UPDATE subscriptions SET status = 'cancelled' WHERE company_id = $1 AND status = 'active'", [req.company.id]);
    await q("INSERT INTO subscriptions (company_id, plan_code, cycle, status) VALUES ($1,'free','monthly','active')", [req.company.id]);
    await audit(req.user.id, 'plan_change', 'subscriptions', req.company.id, { plan: 'free' });
    return res.json({ ok: true, plan: await planFor(req.company.id) });
  }

  const amount = Number(cycle === 'yearly' ? plan.price_yearly : plan.price_monthly);
  const payment = await createPayment({
    userId: req.user.id, companyId: req.company.id, kind: 'subscription', amount,
    meta: { plan_code: planCode, cycle },
  });

  if (stripeConfigured()) {
    try {
      const session = await createCheckoutSession({
        amount, currency: 'USD', reference: payment.reference,
        description: `ICEBACK ${plan.name} (${cycle})`,
        successUrl: `${process.env.APP_URL}/app/billing?paid=1`,
        cancelUrl: `${process.env.APP_URL}/app/billing`,
      });
      await q('UPDATE payments SET provider = $1, provider_ref = $2 WHERE id = $3', ['stripe', session.id, payment.id]);
      return res.status(201).json({ payment, checkout_url: session.url });
    } catch (err) {
      await q('UPDATE payments SET failure_reason = $1 WHERE id = $2', [err.message.slice(0, 500), payment.id]);
      return res.status(201).json({
        payment,
        checkout_url: null,
        warning: 'Card checkout could not be started. Complete the manual payment instead.',
      });
    }
  }

  res.status(201).json({ payment, checkout_url: null, manual: true });
}));

router.post('/addons/:code/purchase', requireAuth, requireCompany, asyncH(async (req, res) => {
  if (!['owner', 'admin'].includes(req.company.member_role)) throw forbidden('Only workspace owners can buy add-ons.');
  const addon = await one('SELECT * FROM addons WHERE code = $1', [req.params.code]);
  if (!addon) throw notFound('Add-on not found.');
  const payment = await createPayment({
    userId: req.user.id, companyId: req.company.id, kind: 'addon', amount: addon.price,
    meta: { addon_code: addon.code, addon_name: addon.name },
  });
  res.status(201).json({ payment, addon });
}));

router.get('/payments', requireAuth, asyncH(async (req, res) => {
  const rows = await q(
    `SELECT * FROM payments WHERE user_id = $1 OR ($2::bigint IS NOT NULL AND company_id = $2)
      ORDER BY created_at DESC LIMIT 100`,
    [req.user.id, req.query.company_id ? Number(req.query.company_id) : null]
  );
  res.json({ items: rows.rows });
}));

router.get('/payments/:id', requireAuth, asyncH(async (req, res) => {
  const payment = await one('SELECT * FROM payments WHERE id = $1', [idParam(req)]);
  if (!payment) throw notFound();
  if (payment.user_id !== req.user.id && req.user.role !== 'admin') throw forbidden();
  res.json({ item: payment });
}));

/* ------------------------------------------------------------------ */
/* Stripe webhook (verified callbacks only)                            */
/* ------------------------------------------------------------------ */

export async function stripeWebhook(req, res) {
  if (!stripeConfigured() || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(503).json({ error: 'Stripe is not connected.' });
  }
  const raw = req.body.toString('utf8');
  if (!verifyStripeSignature(raw, req.headers['stripe-signature'])) {
    return res.status(400).json({ error: 'Invalid signature.' });
  }
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return res.status(400).json({ error: 'Invalid payload.' });
  }
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const reference = session.client_reference_id;
    const { rows } = await pool.query("SELECT * FROM payments WHERE reference = $1 AND status = 'pending'", [reference]);
    if (rows[0]) {
      const { verifyPayment } = await import('../lib/payments.js');
      try {
        await verifyPayment(rows[0].id, null);
        await pool.query("UPDATE payments SET provider = 'stripe', provider_ref = $1 WHERE id = $2", [session.id, rows[0].id]);
      } catch (err) {
        console.error('[stripe] verify failed', err.message);
      }
    }
  }
  res.json({ received: true });
}

export default router;
