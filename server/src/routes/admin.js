import express from 'express';
import { q, one, tx, audit, notify } from '../db.js';
import { asyncH, bad, idParam, notFound, forbidden, paging } from '../lib/http.js';
import { verifyPayment, failPayment, refundPayment } from '../lib/payments.js';
import { cleanFields } from '../lib/resource.js';

const router = express.Router();

router.get('/overview', asyncH(async (_req, res) => {
  const counts = await one(
    `SELECT
      (SELECT count(*)::int FROM users) AS users,
      (SELECT count(*)::int FROM users WHERE created_at >= date_trunc('month', now())) AS users_month,
      (SELECT count(*)::int FROM companies) AS companies,
      (SELECT count(*)::int FROM subscriptions WHERE status = 'active' AND plan_code <> 'free') AS paid_subscriptions,
      (SELECT count(*)::int FROM subscriptions WHERE status = 'active') AS active_subscriptions,
      (SELECT count(*)::int FROM seller_stores) AS stores,
      (SELECT count(*)::int FROM seller_stores WHERE status = 'pending') AS stores_pending,
      (SELECT count(*)::int FROM listings WHERE status = 'active') AS listings,
      (SELECT count(*)::int FROM orders) AS orders,
      (SELECT count(*)::int FROM ad_campaigns WHERE status = 'pending_review') AS ads_pending,
      (SELECT count(*)::int FROM ad_campaigns WHERE status = 'active') AS ads_active,
      (SELECT count(*)::int FROM verification_requests WHERE status IN ('pending','appealed')) AS verifications_pending,
      (SELECT count(*)::int FROM support_tickets WHERE status IN ('open','in_progress')) AS tickets_open,
      (SELECT count(*)::int FROM reports WHERE status = 'open') AS reports_open,
      (SELECT count(*)::int FROM disputes WHERE status IN ('open','investigating')) AS disputes_open,
      (SELECT count(*)::int FROM jobs WHERE status = 'open') AS jobs_open,
      (SELECT count(*)::int FROM ai_usage) AS ai_calls,
      (SELECT COALESCE(sum(size),0)::bigint FROM files) AS storage_bytes`
  );
  const revenue = await one(
    `SELECT
      COALESCE((SELECT sum(amount) FROM payments WHERE status = 'verified'),0) AS verified_total,
      COALESCE((SELECT sum(amount) FROM payments WHERE status = 'verified' AND created_at >= date_trunc('month', now())),0) AS verified_month,
      COALESCE((SELECT sum(amount) FROM payments WHERE status = 'pending'),0) AS pending_total,
      COALESCE((SELECT sum(amount) FROM payments WHERE status = 'verified' AND kind = 'subscription'),0) AS subscriptions,
      COALESCE((SELECT sum(amount) FROM payments WHERE status = 'verified' AND kind = 'marketplace'),0) AS marketplace,
      COALESCE((SELECT sum(amount) FROM payments WHERE status = 'verified' AND kind = 'ad'),0) AS advertising,
      COALESCE((SELECT sum(amount) FROM payments WHERE status = 'verified' AND kind = 'addon'),0) AS addons,
      COALESCE((SELECT sum(commission) FROM orders WHERE status IN ('paid','processing','shipped','delivered')),0) AS commission`
  );
  const series = await q(
    `WITH months AS (SELECT date_trunc('month', now()) - (n || ' months')::interval AS m FROM generate_series(0, 5) AS n)
     SELECT to_char(m,'Mon') AS label,
            COALESCE((SELECT sum(amount) FROM payments WHERE status='verified' AND date_trunc('month', created_at) = months.m),0) AS revenue,
            COALESCE((SELECT count(*) FROM users WHERE date_trunc('month', created_at) = months.m),0) AS signups
       FROM months ORDER BY m`
  );
  const recent = await q(
    `SELECT p.id, p.reference, p.kind, p.amount, p.status, p.created_at, u.username
       FROM payments p LEFT JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 8`
  );
  res.json({ counts, revenue, series: series.rows, recent: recent.rows });
}));

/* ------------------------------------------------------------------ */
/* Users & companies                                                   */
/* ------------------------------------------------------------------ */

router.get('/users', asyncH(async (req, res) => {
  const { limit, offset } = paging(req, 50, 200);
  const params = [];
  let where = '1=1';
  if (req.query.q) {
    params.push(`%${String(req.query.q).slice(0, 80)}%`);
    where = '(u.email ILIKE $1 OR u.full_name ILIKE $1 OR u.username ILIKE $1)';
  }
  const rows = await q(
    `SELECT u.id, u.email, u.full_name, u.username, u.role, u.status, u.created_at, u.last_login_at,
            p.verified, p.account_type,
            (SELECT count(*)::int FROM company_members m WHERE m.user_id = u.id) AS workspaces,
            (SELECT count(*)::int FROM seller_stores s WHERE s.user_id = u.id) AS stores
       FROM users u LEFT JOIN profiles p ON p.user_id = u.id
      WHERE ${where} ORDER BY u.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  const total = await one(`SELECT count(*)::int AS n FROM users u WHERE ${where}`, params);
  res.json({ items: rows.rows, total: total.n });
}));

router.patch('/users/:id', asyncH(async (req, res) => {
  const id = idParam(req);
  const target = await one('SELECT * FROM users WHERE id = $1', [id]);
  if (!target) throw notFound();
  const role = ['user', 'admin'].includes(req.body.role) ? req.body.role : null;
  const status = ['active', 'suspended'].includes(req.body.status) ? req.body.status : null;
  if (!role && !status) throw bad('Nothing to update.');
  if (id === req.user.id && role === 'user') throw bad('You cannot remove your own administrator access.');
  const row = await one(
    `UPDATE users SET role = COALESCE($1, role), status = COALESCE($2, status) WHERE id = $3 RETURNING id, email, role, status`,
    [role, status, id]
  );
  await audit(req.user.id, 'user_update', 'users', id, { role, status });
  res.json({ item: row });
}));

router.get('/companies', asyncH(async (req, res) => {
  const rows = await q(
    `SELECT c.*, u.email AS owner_email, u.username AS owner_username,
            (SELECT plan_code FROM subscriptions s WHERE s.company_id = c.id AND s.status = 'active' LIMIT 1) AS plan_code,
            (SELECT count(*)::int FROM company_members m WHERE m.company_id = c.id) AS members,
            (SELECT count(*)::int FROM customers cu WHERE cu.company_id = c.id) AS customers
       FROM companies c JOIN users u ON u.id = c.owner_id
      ORDER BY c.created_at DESC LIMIT 200`
  );
  res.json({ items: rows.rows });
}));

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

router.get('/payments', asyncH(async (req, res) => {
  const params = [];
  const where = ['1=1'];
  if (req.query.status) { params.push(req.query.status); where.push(`p.status = $${params.length}`); }
  if (req.query.kind) { params.push(req.query.kind); where.push(`p.kind = $${params.length}`); }
  const rows = await q(
    `SELECT p.*, u.username, u.email, c.name AS company_name
       FROM payments p LEFT JOIN users u ON u.id = p.user_id LEFT JOIN companies c ON c.id = p.company_id
      WHERE ${where.join(' AND ')} ORDER BY p.created_at DESC LIMIT 200`,
    params
  );
  res.json({ items: rows.rows });
}));

router.post('/payments/:id/verify', asyncH(async (req, res) => {
  const payment = await verifyPayment(idParam(req), req.user.id);
  res.json({ item: payment });
}));

router.post('/payments/:id/reject', asyncH(async (req, res) => {
  const payment = await failPayment(idParam(req), req.user.id, req.body.reason);
  res.json({ item: payment });
}));

router.post('/payments/:id/refund', asyncH(async (req, res) => {
  const refund = await refundPayment(idParam(req), req.user.id, req.body.reason);
  res.json({ item: refund });
}));

/* ------------------------------------------------------------------ */
/* Verification                                                        */
/* ------------------------------------------------------------------ */

router.get('/verifications', asyncH(async (req, res) => {
  const params = [];
  let where = '1=1';
  if (req.query.status) { params.push(req.query.status); where = 'v.status = $1'; }
  const rows = await q(
    `SELECT v.*, u.username, u.email, u.full_name AS account_name, p.verified AS currently_verified
       FROM verification_requests v JOIN users u ON u.id = v.user_id
       LEFT JOIN profiles p ON p.user_id = v.user_id
      WHERE ${where} ORDER BY v.created_at DESC LIMIT 200`,
    params
  );
  res.json({ items: rows.rows });
}));

router.patch('/verifications/:id', asyncH(async (req, res) => {
  const id = idParam(req);
  const request = await one('SELECT * FROM verification_requests WHERE id = $1', [id]);
  if (!request) throw notFound();
  const status = ['approved', 'rejected'].includes(req.body.status) ? req.body.status : null;
  if (!status) throw bad('Choose approve or reject.');
  const note = req.body.review_note ? String(req.body.review_note).slice(0, 1000) : null;

  await tx(async (client) => {
    await client.query(
      `UPDATE verification_requests SET status = $1, review_note = $2, reviewer_id = $3, decided_at = now(),
              expires_at = CASE WHEN $1 = 'approved' THEN now() + interval '1 year' ELSE NULL END
        WHERE id = $4`,
      [status, note, req.user.id, id]
    );
    if (status === 'approved') {
      await client.query(
        `UPDATE profiles SET verified = true, verified_until = now() + interval '1 year', updated_at = now() WHERE user_id = $1`,
        [request.user_id]
      );
    } else {
      await client.query('UPDATE profiles SET verified = false, verified_until = NULL WHERE user_id = $1', [request.user_id]);
    }
  });

  await notify(request.user_id, 'verification', `Verification ${status}`,
    status === 'approved' ? 'Your account is now ICEBACK VERIFIED.' : `Your verification was not approved. ${note || ''}`.trim(),
    '/app/verification');
  await audit(req.user.id, 'verification_review', 'verification_requests', id, { status });
  res.json({ ok: true });
}));

/* ------------------------------------------------------------------ */
/* Moderation: reports, tickets, contact                               */
/* ------------------------------------------------------------------ */

router.get('/reports', asyncH(async (_req, res) => {
  const rows = await q(
    `SELECT r.*, u.username AS reporter FROM reports r JOIN users u ON u.id = r.reporter_id
      ORDER BY r.created_at DESC LIMIT 200`
  );
  res.json({ items: rows.rows });
}));

router.patch('/reports/:id', asyncH(async (req, res) => {
  const status = ['open', 'reviewed', 'actioned', 'dismissed'].includes(req.body.status) ? req.body.status : null;
  if (!status) throw bad('Choose a valid status.');
  const row = await one('UPDATE reports SET status = $1 WHERE id = $2 RETURNING *', [status, idParam(req)]);
  if (!row) throw notFound();
  await audit(req.user.id, 'report_review', 'reports', row.id, { status });
  res.json({ item: row });
}));

router.get('/tickets', asyncH(async (_req, res) => {
  const rows = await q(
    `SELECT t.*, u.username, u.email,
            (SELECT count(*)::int FROM ticket_messages m WHERE m.ticket_id = t.id) AS messages
       FROM support_tickets t JOIN users u ON u.id = t.user_id ORDER BY t.created_at DESC LIMIT 200`
  );
  res.json({ items: rows.rows });
}));

router.patch('/tickets/:id', asyncH(async (req, res) => {
  const status = ['open', 'in_progress', 'resolved', 'closed'].includes(req.body.status) ? req.body.status : null;
  const priority = ['low', 'normal', 'high', 'urgent'].includes(req.body.priority) ? req.body.priority : null;
  if (!status && !priority) throw bad('Nothing to update.');
  const row = await one(
    `UPDATE support_tickets SET status = COALESCE($1, status), priority = COALESCE($2, priority), updated_at = now()
      WHERE id = $3 RETURNING *`,
    [status, priority, idParam(req)]
  );
  if (!row) throw notFound();
  await notify(row.user_id, 'support', 'Support ticket updated', `Your ticket "${row.subject}" is now ${row.status}.`, '/app/support');
  res.json({ item: row });
}));

router.post('/tickets/:id/reply', asyncH(async (req, res) => {
  const id = idParam(req);
  const body = String(req.body.body || '').trim();
  if (!body) throw bad('Write a reply.');
  const ticket = await one('SELECT * FROM support_tickets WHERE id = $1', [id]);
  if (!ticket) throw notFound();
  const message = await one(
    'INSERT INTO ticket_messages (ticket_id, user_id, body) VALUES ($1,$2,$3) RETURNING *',
    [id, req.user.id, body.slice(0, 4000)]
  );
  await q("UPDATE support_tickets SET status = 'in_progress', updated_at = now() WHERE id = $1", [id]);
  await notify(ticket.user_id, 'support', 'New reply on your ticket', body.slice(0, 140), '/app/support');
  res.status(201).json({ item: message });
}));

router.get('/contact', asyncH(async (_req, res) => {
  const rows = await q('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200');
  res.json({ items: rows.rows });
}));

router.patch('/contact/:id', asyncH(async (req, res) => {
  const status = ['new', 'read', 'replied'].includes(req.body.status) ? req.body.status : null;
  if (!status) throw bad('Choose a valid status.');
  const row = await one('UPDATE contact_messages SET status = $1 WHERE id = $2 RETURNING *', [status, idParam(req)]);
  if (!row) throw notFound();
  res.json({ item: row });
}));

/* ------------------------------------------------------------------ */
/* Integrations, plans, settings, audit                                */
/* ------------------------------------------------------------------ */

router.get('/integrations', asyncH(async (_req, res) => {
  const rows = await q('SELECT * FROM integration_settings ORDER BY category, name');
  res.json({
    items: rows.rows.map((row) => {
      const envKeys = row.config?.env || [];
      const credentialsPresent = envKeys.length > 0 && envKeys.every((k) => !!process.env[k]);
      return { ...row, config: { ...row.config, env: envKeys }, credentials_present: credentialsPresent };
    }),
  });
}));

router.patch('/integrations/:code', asyncH(async (req, res) => {
  const status = ['NOT_CONNECTED', 'CONFIGURED', 'CONNECTED'].includes(req.body.status) ? req.body.status : null;
  if (!status) throw bad('Choose a valid integration status.');
  const row = await one(
    'UPDATE integration_settings SET status = $1, updated_at = now() WHERE code = $2 RETURNING *',
    [status, req.params.code]
  );
  if (!row) throw notFound();
  await audit(req.user.id, 'integration_update', 'integration_settings', row.code, { status });
  res.json({ item: row });
}));

router.get('/plans', asyncH(async (_req, res) => {
  const rows = await q('SELECT * FROM plans ORDER BY sort');
  res.json({ items: rows.rows });
}));

router.patch('/plans/:code', asyncH(async (req, res) => {
  const plan = await one('SELECT * FROM plans WHERE code = $1', [req.params.code]);
  if (!plan) throw notFound();
  const values = cleanFields([
    { name: 'name', max: 80 },
    { name: 'price_monthly', type: 'number', min: 0 },
    { name: 'price_yearly', type: 'number', min: 0 },
    { name: 'limits', type: 'json' },
    { name: 'features', type: 'json' },
    { name: 'is_public', type: 'bool' },
  ], req.body, { partial: true });
  const keys = Object.keys(values);
  if (!keys.length) throw bad('Nothing to update.');
  const row = await one(
    `UPDATE plans SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE code = $${keys.length + 1} RETURNING *`,
    [...Object.values(values), plan.code]
  );
  await audit(req.user.id, 'plan_update', 'plans', plan.code, { fields: keys });
  res.json({ item: row });
}));

router.get('/settings', asyncH(async (_req, res) => {
  const rows = await q('SELECT * FROM platform_settings ORDER BY key');
  res.json({ items: rows.rows });
}));

router.put('/settings/:key', asyncH(async (req, res) => {
  if (req.body.value === undefined) throw bad('Provide a value.');
  const row = await one(
    `INSERT INTO platform_settings (key, value, updated_at) VALUES ($1,$2,now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now() RETURNING *`,
    [req.params.key, JSON.stringify(req.body.value)]
  );
  await audit(req.user.id, 'setting_update', 'platform_settings', req.params.key);
  res.json({ item: row });
}));

router.get('/audit', asyncH(async (req, res) => {
  const { limit, offset } = paging(req, 100, 200);
  const rows = await q(
    `SELECT a.*, u.username FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
      ORDER BY a.created_at DESC LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  res.json({ items: rows.rows });
}));

router.get('/ai-usage', asyncH(async (_req, res) => {
  const rows = await q(
    `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day, count(*)::int AS calls, COALESCE(sum(tokens),0)::int AS tokens
       FROM ai_usage GROUP BY 1 ORDER BY 1 DESC LIMIT 30`
  );
  const totals = await one('SELECT count(*)::int AS calls, COALESCE(sum(tokens),0)::int AS tokens FROM ai_usage');
  res.json({ items: rows.rows, totals });
}));

export default router;
