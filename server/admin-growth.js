'use strict';
const express = require('express');
const { db } = require('./db');
const { requireAdmin, audit } = require('./auth');
const { statsFor, campaignDto, packageDto, sweepAds } = require('./ads');

const router = express.Router();

const str = (v, max = 500) => String(v == null ? '' : v).trim().slice(0, max);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

function notify(userId, title, body) {
  db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)').run(userId, title, body || null);
}

/* ----------------------------- verifications ----------------------------- */

router.get('/admin/verifications', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT v.*, u.name AS user_name, u.email AS user_email, pr.username
         FROM verifications v JOIN users u ON u.id = v.user_id LEFT JOIN profiles pr ON pr.user_id = v.user_id
        ORDER BY CASE v.status WHEN 'pending' THEN 0 ELSE 1 END, v.id DESC LIMIT 200`
    )
    .all();
  res.json(rows.map((v) => ({
    id: v.id, userId: v.user_id, userName: v.user_name, userEmail: v.user_email, username: v.username,
    kind: v.kind, fullName: v.full_name, businessName: v.business_name, registrationNumber: v.registration_number,
    document: v.document, notes: v.notes, status: v.status, adminNote: v.admin_note,
    submittedAt: v.submitted_at, reviewedAt: v.reviewed_at, expiresAt: v.expires_at,
  })));
});

router.patch('/admin/verifications/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM verifications WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Application not found.' });
  const action = str(req.body && req.body.action, 20);
  if (!['approve', 'reject'].includes(action)) return res.status(400).json({ error: 'Action must be approve or reject.' });
  const note = str(req.body && req.body.note, 600);
  if (action === 'approve') {
    const months = Math.max(1, Math.min(60, Math.round(num(req.body && req.body.months, 12))));
    const expires = new Date(Date.now() + months * 30 * 864e5).toISOString().slice(0, 19).replace('T', ' ');
    db.prepare("UPDATE verifications SET status = 'approved', admin_note = ?, reviewed_at = datetime('now'), expires_at = ? WHERE id = ?").run(note || null, expires, row.id);
    notify(row.user_id, 'ICEBACK VERIFIED — approved', `Your ${row.kind} verification is approved. The badge shows on your profile until ${expires.slice(0, 10)}.`);
    audit(req.user.id, 'admin.verification.approve', 'verifications', row.id, { months });
  } else {
    if (!note) return res.status(400).json({ error: 'Add a reason so the applicant knows what to fix.' });
    db.prepare("UPDATE verifications SET status = 'rejected', admin_note = ?, reviewed_at = datetime('now') WHERE id = ?").run(note, row.id);
    notify(row.user_id, 'Verification application needs attention', note);
    audit(req.user.id, 'admin.verification.reject', 'verifications', row.id);
  }
  res.json({ ok: true, status: action === 'approve' ? 'approved' : 'rejected' });
});

/* -------------------------------- adverts -------------------------------- */

router.get('/admin/ads', requireAdmin, (_req, res) => {
  sweepAds();
  const rows = db.prepare('SELECT * FROM ad_campaigns ORDER BY CASE status WHEN \'pending\' THEN 0 ELSE 1 END, id DESC LIMIT 200').all();
  const stats = statsFor(rows.map((r) => r.id));
  const packages = Object.fromEntries(db.prepare('SELECT * FROM ad_packages').all().map((p) => [p.code, p]));
  const users = Object.fromEntries(db.prepare('SELECT id, name, email FROM users').all().map((u) => [u.id, u]));
  res.json(rows.map((c) => ({
    ...campaignDto(c, stats, packages[c.package_code]),
    advertiser: users[c.user_id] ? { id: c.user_id, name: users[c.user_id].name, email: users[c.user_id].email } : null,
  })));
});

router.patch('/admin/ads/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM ad_campaigns WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Campaign not found.' });
  const action = str(req.body && req.body.action, 20);
  const note = str(req.body && req.body.note, 600);
  const pkg = db.prepare('SELECT * FROM ad_packages WHERE code = ?').get(row.package_code);
  if (action === 'approve') {
    if (pkg && pkg.price > 0 && row.payment_status !== 'confirmed') {
      return res.status(400).json({ error: 'Confirm the advertiser\'s payment before approving this campaign.' });
    }
    const start = row.start_at ? new Date(`${row.start_at.replace(' ', 'T')}Z`) : new Date();
    const status = start.getTime() > Date.now() ? 'approved' : 'active';
    db.prepare("UPDATE ad_campaigns SET status = ?, review_note = ?, updated_at = datetime('now') WHERE id = ?").run(status, note || null, row.id);
    notify(row.user_id, 'Advertisement approved', status === 'active'
      ? `"${row.name}" is now live. It stops automatically on ${row.end_at || 'its end date'}.`
      : `"${row.name}" is approved and starts on ${row.start_at}.`);
    audit(req.user.id, 'admin.ad.approve', 'ad_campaigns', row.id, { status });
  } else if (action === 'reject') {
    if (!note) return res.status(400).json({ error: 'Add a reason for the rejection.' });
    db.prepare("UPDATE ad_campaigns SET status = 'rejected', review_note = ?, updated_at = datetime('now') WHERE id = ?").run(note, row.id);
    notify(row.user_id, 'Advertisement rejected', note);
    audit(req.user.id, 'admin.ad.reject', 'ad_campaigns', row.id);
  } else if (action === 'suspend') {
    db.prepare("UPDATE ad_campaigns SET status = 'suspended', review_note = ?, updated_at = datetime('now') WHERE id = ?").run(note || 'Suspended by administrator.', row.id);
    notify(row.user_id, 'Advertisement suspended', note || 'An administrator suspended this campaign.');
    audit(req.user.id, 'admin.ad.suspend', 'ad_campaigns', row.id);
  } else {
    return res.status(400).json({ error: 'Action must be approve, reject or suspend.' });
  }
  res.json({ ok: true });
});

router.get('/admin/ad-packages', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM ad_packages ORDER BY sort').all().map(packageDto));
});

router.patch('/admin/ad-packages/:code', requireAdmin, (req, res) => {
  const pkg = db.prepare('SELECT * FROM ad_packages WHERE code = ?').get(str(req.params.code, 40));
  if (!pkg) return res.status(404).json({ error: 'Package not found.' });
  const allowed = JSON.parse(pkg.placements_json || '[]');
  const requested = Array.isArray(req.body && req.body.placements) ? req.body.placements : allowed;
  const placements = requested.filter((p) => typeof p === 'string' && /^[a-z_]{2,30}$/.test(p));
  db.prepare('UPDATE ad_packages SET price = ?, days = ?, campaign_limit = ?, creative_limit = ?, budget_max = ?, cpc = ?, placements_json = ?, active = ? WHERE code = ?').run(
    Math.max(0, num(req.body && req.body.price, pkg.price)),
    Math.max(1, Math.round(num(req.body && req.body.days, pkg.days))),
    Math.max(0, Math.round(num(req.body && req.body.campaignLimit, pkg.campaign_limit))),
    Math.max(0, Math.round(num(req.body && req.body.creativeLimit, pkg.creative_limit))),
    Math.max(0, num(req.body && req.body.budgetMax, pkg.budget_max)),
    Math.max(0, num(req.body && req.body.cpc, pkg.cpc)),
    JSON.stringify(placements.length ? placements : allowed),
    req.body && req.body.active === false ? 0 : 1,
    pkg.code
  );
  audit(req.user.id, 'admin.ad_package.update', 'ad_packages', null, { code: pkg.code });
  res.json({ ok: true, package: packageDto(db.prepare('SELECT * FROM ad_packages WHERE code = ?').get(pkg.code)) });
});

/* -------------------------------- payments ------------------------------- */

router.get('/admin/payments', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, u.name AS user_name, u.email AS user_email
         FROM payments p JOIN users u ON u.id = p.user_id
        ORDER BY CASE p.status WHEN 'pending' THEN 0 ELSE 1 END, p.id DESC LIMIT 200`
    )
    .all();
  res.json(rows.map((p) => ({
    id: p.id, userId: p.user_id, userName: p.user_name, userEmail: p.user_email, kind: p.kind,
    reference: p.reference, amount: p.amount, currency: p.currency, method: p.method, status: p.status,
    provider: p.provider, note: p.note, entity: p.entity, entityId: p.entity_id,
    createdAt: p.created_at, confirmedAt: p.confirmed_at,
  })));
});

router.patch('/admin/payments/:id', requireAdmin, (req, res) => {
  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(Number(req.params.id));
  if (!payment) return res.status(404).json({ error: 'Payment not found.' });
  const status = str(req.body && req.body.status, 20);
  if (!['confirmed', 'rejected'].includes(status)) return res.status(400).json({ error: 'Status must be confirmed or rejected.' });
  if (payment.status !== 'pending') return res.status(400).json({ error: 'This payment has already been reviewed.' });
  db.prepare('UPDATE payments SET status = ?, confirmed_at = datetime(\'now\'), confirmed_by = ? WHERE id = ?').run(status, req.user.id, payment.id);

  if (payment.entity === 'ad_campaign') {
    const campaign = db.prepare('SELECT * FROM ad_campaigns WHERE id = ?').get(Number(payment.entity_id));
    if (campaign) {
      db.prepare('UPDATE ad_campaigns SET payment_status = ? WHERE id = ?').run(status === 'confirmed' ? 'confirmed' : 'rejected', campaign.id);
      notify(payment.user_id,
        status === 'confirmed' ? 'Advertising payment confirmed' : 'Advertising payment could not be verified',
        status === 'confirmed'
          ? `Reference ${payment.reference} is confirmed. "${campaign.name}" now waits for creative review.`
          : `Reference ${payment.reference} was not confirmed. Contact +263 78 837 7887 if you already paid.`);
    }
  } else if (payment.entity === 'company') {
    if (status === 'confirmed') {
      db.prepare("UPDATE subscriptions SET status = 'active' WHERE company_id = ?").run(Number(payment.entity_id));
      notify(payment.user_id, 'Plan payment confirmed', `Reference ${payment.reference} is confirmed and your plan is active.`);
    } else {
      notify(payment.user_id, 'Plan payment could not be verified', `Reference ${payment.reference} was not confirmed. Contact +263 78 837 7887 if you already paid.`);
    }
  } else {
    notify(payment.user_id, status === 'confirmed' ? 'Payment confirmed' : 'Payment not confirmed', `Reference ${payment.reference}.`);
  }
  audit(req.user.id, `admin.payment.${status}`, 'payments', payment.id, { reference: payment.reference });
  res.json({ ok: true, status });
});

/* -------------------------------- reports -------------------------------- */

router.get('/admin/reports', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, u.name AS reporter,
              CASE WHEN r.target_type = 'post' THEN (SELECT substr(content,1,80) FROM posts WHERE id = r.target_id)
                   WHEN r.target_type = 'profile' THEN (SELECT display_name FROM profiles WHERE user_id = r.target_id)
                   ELSE NULL END AS target_label
         FROM reports r LEFT JOIN users u ON u.id = r.reporter_id
        ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END, r.id DESC LIMIT 100`
    )
    .all();
  res.json(rows);
});

router.patch('/admin/reports/:id', requireAdmin, (req, res) => {
  const status = str(req.body && req.body.status, 20);
  if (!['open', 'resolved', 'dismissed'].includes(status)) return res.status(400).json({ error: 'Status must be open, resolved or dismissed.' });
  db.prepare('UPDATE reports SET status = ? WHERE id = ?').run(status, Number(req.params.id));
  audit(req.user.id, 'admin.report.status', 'reports', Number(req.params.id), { status });
  res.json({ ok: true });
});

module.exports = { router };
