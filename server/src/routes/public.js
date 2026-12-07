import express from 'express';
import { q, one } from '../db.js';
import { asyncH, bad } from '../lib/http.js';

const router = express.Router();

router.get('/divisions', asyncH(async (_req, res) => {
  const rows = await q('SELECT * FROM divisions ORDER BY sort');
  res.json({ items: rows.rows });
}));

router.get('/divisions/:code', asyncH(async (req, res) => {
  const row = await one('SELECT * FROM divisions WHERE code = $1', [String(req.params.code)]);
  if (!row) throw bad('Unknown division.');
  res.json({ item: row });
}));

router.get('/integrations', asyncH(async (_req, res) => {
  const rows = await q('SELECT code, name, category, status, updated_at FROM integration_settings ORDER BY category, name');
  res.json({ items: rows.rows });
}));

router.get('/stats', asyncH(async (_req, res) => {
  const row = await one(
    `SELECT
      (SELECT count(*)::int FROM companies) AS businesses,
      (SELECT count(*)::int FROM listings WHERE status = 'active') AS listings,
      (SELECT count(*)::int FROM jobs WHERE status = 'open') AS jobs,
      (SELECT count(*)::int FROM seller_stores WHERE status = 'approved') AS stores,
      (SELECT count(*)::int FROM orders WHERE status IN ('paid','processing','shipped','delivered')) AS orders_fulfilled`
  );
  res.json({ stats: row });
}));

router.get('/plans', asyncH(async (_req, res) => {
  const rows = await q('SELECT * FROM plans WHERE is_public ORDER BY sort');
  res.json({ items: rows.rows });
}));

router.post('/contact', asyncH(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const body = String(req.body.body || '').trim();
  if (name.length < 2) throw bad('Enter your name.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('Enter a valid email address.');
  if (body.length < 10) throw bad('Tell us a little more about what you need.');
  await q(
    'INSERT INTO contact_messages (name, email, subject, body) VALUES ($1,$2,$3,$4)',
    [name.slice(0, 120), email.slice(0, 160), String(req.body.subject || '').slice(0, 160) || null, body.slice(0, 4000)]
  );
  res.status(201).json({ ok: true, message: 'Thanks — your message reached our team.' });
}));

export default router;
