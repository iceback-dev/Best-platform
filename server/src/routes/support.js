import express from 'express';
import { q, one } from '../db.js';
import { asyncH, bad, idParam, notFound } from '../lib/http.js';

const router = express.Router();

router.get('/tickets', asyncH(async (req, res) => {
  const rows = await q(
    `SELECT t.*, (SELECT count(*)::int FROM ticket_messages m WHERE m.ticket_id = t.id) AS messages
       FROM support_tickets t WHERE t.user_id = $1 ORDER BY t.created_at DESC`,
    [req.user.id]
  );
  res.json({ items: rows.rows });
}));

router.post('/tickets', asyncH(async (req, res) => {
  const subject = String(req.body.subject || '').trim();
  const body = String(req.body.body || '').trim();
  if (subject.length < 3) throw bad('Enter a subject.');
  if (body.length < 10) throw bad('Describe your issue in at least 10 characters.');
  const row = await one(
    'INSERT INTO support_tickets (user_id, subject, body, priority) VALUES ($1,$2,$3,$4) RETURNING *',
    [req.user.id, subject.slice(0, 160), body.slice(0, 5000),
      ['low', 'normal', 'high', 'urgent'].includes(req.body.priority) ? req.body.priority : 'normal']
  );
  res.status(201).json({ item: row });
}));

router.get('/tickets/:id', asyncH(async (req, res) => {
  const id = idParam(req);
  const ticket = await one('SELECT * FROM support_tickets WHERE id = $1 AND user_id = $2', [id, req.user.id]);
  if (!ticket) throw notFound();
  const messages = await q(
    `SELECT m.*, u.username, u.role FROM ticket_messages m JOIN users u ON u.id = m.user_id
      WHERE m.ticket_id = $1 ORDER BY m.created_at`,
    [id]
  );
  res.json({ item: ticket, messages: messages.rows });
}));

router.post('/tickets/:id/messages', asyncH(async (req, res) => {
  const id = idParam(req);
  const body = String(req.body.body || '').trim();
  if (!body) throw bad('Write a message first.');
  const ticket = await one('SELECT * FROM support_tickets WHERE id = $1 AND user_id = $2', [id, req.user.id]);
  if (!ticket) throw notFound();
  const row = await one(
    'INSERT INTO ticket_messages (ticket_id, user_id, body) VALUES ($1,$2,$3) RETURNING *',
    [id, req.user.id, body.slice(0, 4000)]
  );
  await q("UPDATE support_tickets SET status = CASE WHEN status = 'resolved' THEN 'open' ELSE status END, updated_at = now() WHERE id = $1", [id]);
  res.status(201).json({ item: row });
}));

export default router;
