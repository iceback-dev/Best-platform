import express from 'express';
import { q, one, tx, audit, notify } from '../db.js';
import { asyncH, bad, idParam, notFound, forbidden } from '../lib/http.js';
import { cleanFields } from '../lib/resource.js';
import { requireAuth, requireAdmin, optionalAuth } from '../lib/auth.js';
import { createPayment } from '../lib/payments.js';

const router = express.Router();

const PLACEMENTS = ['home', 'feed', 'marketplace', 'directory', 'search'];

async function runExpiryJobs() {
  await tx(async (client) => {
    await client.query("UPDATE ad_campaigns SET status = 'expired' WHERE status = 'active' AND end_date < CURRENT_DATE");
    const { rows } = await client.query(
      `SELECT id, advertiser_id, name, end_date FROM ad_campaigns
        WHERE status = 'active' AND end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 3
          AND expiry_notified_at IS NULL`
    );
    for (const row of rows) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, link)
         VALUES ($1,'ads','Campaign ending soon',$2,'/app/ads')`,
        [row.advertiser_id, `"${row.name}" stops running on ${new Date(row.end_date).toISOString().slice(0, 10)}. Renew to keep it live.`]
      );
      await client.query('UPDATE ad_campaigns SET expiry_notified_at = now() WHERE id = $1', [row.id]);
    }
  });
}

/* ------------------------------------------------------------------ */
/* Public                                                              */
/* ------------------------------------------------------------------ */

router.get('/packages', asyncH(async (_req, res) => {
  const rows = await q('SELECT * FROM ad_packages ORDER BY sort');
  res.json({ items: rows.rows });
}));

router.get('/serve', asyncH(async (req, res) => {
  const placement = PLACEMENTS.includes(req.query.placement) ? req.query.placement : 'home';
  await runExpiryJobs();
  const rows = await q(
    `SELECT c.id, c.headline, c.body, c.image_url, c.destination_url, c.placement, c.name,
            u.username AS advertiser_username
       FROM ad_campaigns c JOIN users u ON u.id = c.advertiser_id
      WHERE c.status = 'active'
        AND c.start_date <= CURRENT_DATE AND c.end_date >= CURRENT_DATE
        AND c.package_code IS NOT NULL
        AND (SELECT placements FROM ad_packages p WHERE p.code = c.package_code) @> $1::jsonb
      ORDER BY c.created_at DESC LIMIT 3`,
    [JSON.stringify([placement])]
  );
  res.json({ items: rows.rows });
}));

router.post('/track/:id/:kind', optionalAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const kind = req.params.kind === 'click' ? 'click' : req.params.kind === 'impression' ? 'impression' : null;
  if (!kind) throw bad('Unknown event.');
  const campaign = await one(
    `SELECT id, destination_url FROM ad_campaigns
      WHERE id = $1 AND status = 'active' AND start_date <= CURRENT_DATE AND end_date >= CURRENT_DATE`,
    [id]
  );
  if (!campaign) throw notFound('Campaign is not running.');
  await q('INSERT INTO ad_events (campaign_id, kind) VALUES ($1,$2)', [id, kind]);
  res.json({ ok: true, destination_url: kind === 'click' ? campaign.destination_url : null });
}));

/* ------------------------------------------------------------------ */
/* Advertiser                                                          */
/* ------------------------------------------------------------------ */

router.get('/campaigns', requireAuth, asyncH(async (req, res) => {
  await runExpiryJobs();
  const rows = await q(
    `SELECT c.*, p.name AS package_name, p.price AS package_price, p.duration_days,
            (SELECT count(*)::int FROM ad_events e WHERE e.campaign_id = c.id AND e.kind = 'impression') AS impressions,
            (SELECT count(*)::int FROM ad_events e WHERE e.campaign_id = c.id AND e.kind = 'click') AS clicks,
            pay.status AS payment_status, pay.reference AS payment_reference
       FROM ad_campaigns c
       LEFT JOIN ad_packages p ON p.code = c.package_code
       LEFT JOIN payments pay ON pay.kind = 'ad' AND (pay.meta->>'campaign_id')::bigint = c.id
      WHERE c.advertiser_id = $1 ORDER BY c.created_at DESC`,
    [req.user.id]
  );
  const totals = rows.rows.reduce((acc, c) => {
    acc.impressions += c.impressions;
    acc.clicks += c.clicks;
    acc.spend += ['active', 'expired'].includes(c.status) ? Number(c.package_price || 0) : 0;
    return acc;
  }, { impressions: 0, clicks: 0, spend: 0 });
  res.json({
    items: rows.rows,
    totals: { ...totals, ctr: totals.impressions ? Math.round((totals.clicks / totals.impressions) * 10000) / 100 : 0 },
  });
}));

router.post('/campaigns', requireAuth, asyncH(async (req, res) => {
  const values = cleanFields([
    { name: 'name', required: true, max: 120 },
    { name: 'headline', required: true, max: 120 },
    { name: 'body', max: 400 },
    { name: 'image_url', max: 500 },
    { name: 'destination_url', max: 500 },
    { name: 'placement', type: 'enum', enum: PLACEMENTS, default: 'home' },
    { name: 'package_code', required: true, max: 40 },
    { name: 'start_date', type: 'date' },
  ], req.body);

  const pack = await one('SELECT * FROM ad_packages WHERE code = $1', [values.package_code]);
  if (!pack) throw bad('Choose a valid advertising package.');
  if (!pack.placements.includes(values.placement)) {
    throw bad(`The ${pack.name} package does not include the ${values.placement} placement.`);
  }
  if (!values.destination_url && !values.image_url) throw bad('Add a destination link or a creative image.');

  const live = await one(
    `SELECT count(*)::int AS n FROM ad_campaigns
      WHERE advertiser_id = $1 AND package_code = $2 AND status IN ('pending_payment','pending_review','active')`,
    [req.user.id, pack.code]
  );
  if (live.n >= pack.campaign_limit) {
    throw bad(`The ${pack.name} package allows ${pack.campaign_limit} live campaign(s). Wait for one to expire or choose a bigger package.`);
  }

  const startDate = values.start_date || new Date().toISOString().slice(0, 10);
  const end = new Date(startDate);
  end.setDate(end.getDate() + pack.duration_days);

  const campaign = await one(
    `INSERT INTO ad_campaigns (advertiser_id, package_code, name, headline, body, image_url, destination_url,
                               placement, budget, start_date, end_date, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [req.user.id, pack.code, values.name, values.headline, values.body, values.image_url,
      values.destination_url, values.placement, pack.price, startDate, end.toISOString().slice(0, 10),
      Number(pack.price) > 0 ? 'pending_payment' : 'pending_review']
  );

  let payment = null;
  if (Number(pack.price) > 0) {
    payment = await createPayment({
      userId: req.user.id, companyId: req.body.company_id || null, kind: 'ad',
      amount: pack.price, meta: { campaign_id: campaign.id, package_code: pack.code, duration_days: pack.duration_days },
    });
  }
  await audit(req.user.id, 'campaign_create', 'ad_campaigns', campaign.id, { package: pack.code });
  res.status(201).json({ item: campaign, payment, package: pack });
}));

router.patch('/campaigns/:id', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const campaign = await one('SELECT * FROM ad_campaigns WHERE id = $1', [id]);
  if (!campaign) throw notFound();
  if (campaign.advertiser_id !== req.user.id) throw forbidden();
  if (!['draft', 'pending_payment', 'rejected', 'paused'].includes(campaign.status)) {
    throw bad('Running or reviewed campaigns can only be renewed.');
  }
  const values = cleanFields([
    { name: 'name', max: 120 },
    { name: 'headline', max: 120 },
    { name: 'body', max: 400 },
    { name: 'image_url', max: 500 },
    { name: 'destination_url', max: 500 },
  ], req.body, { partial: true });
  const keys = Object.keys(values);
  if (!keys.length) throw bad('Nothing to update.');
  const row = await one(
    `UPDATE ad_campaigns SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')}, status = 'pending_review'
      WHERE id = $${keys.length + 1} RETURNING *`,
    [...Object.values(values), id]
  );
  res.json({ item: row });
}));

router.post('/campaigns/:id/renew', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const campaign = await one('SELECT * FROM ad_campaigns WHERE id = $1', [id]);
  if (!campaign) throw notFound();
  if (campaign.advertiser_id !== req.user.id) throw forbidden();
  if (!['expired', 'active', 'paused'].includes(campaign.status)) throw bad('Only active or expired campaigns can be renewed.');
  const pack = await one('SELECT * FROM ad_packages WHERE code = $1', [campaign.package_code]);
  if (!pack) throw bad('The original package is no longer available.');
  const payment = await createPayment({
    userId: req.user.id, companyId: campaign.company_id, kind: 'ad', amount: pack.price,
    meta: { campaign_id: campaign.id, renew: true, duration_days: pack.duration_days, package_code: pack.code },
  });
  res.status(201).json({ payment });
}));

router.get('/campaigns/:id/report', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const campaign = await one('SELECT * FROM ad_campaigns WHERE id = $1', [id]);
  if (!campaign) throw notFound();
  if (campaign.advertiser_id !== req.user.id && req.user.role !== 'admin') throw forbidden();
  const daily = await q(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day,
            (SELECT count(*)::int FROM ad_events e WHERE e.campaign_id = $1 AND e.kind = 'impression' AND e.created_at::date = d) AS impressions,
            (SELECT count(*)::int FROM ad_events e WHERE e.campaign_id = $1 AND e.kind = 'click' AND e.created_at::date = d) AS clicks
       FROM generate_series($2::date, $3::date, '1 day') AS d ORDER BY d`,
    [id, campaign.start_date, campaign.end_date]
  );
  res.json({ campaign, daily: daily.rows });
}));

/* ------------------------------------------------------------------ */
/* Admin review                                                        */
/* ------------------------------------------------------------------ */

router.get('/admin/campaigns', requireAuth, requireAdmin, asyncH(async (req, res) => {
  await runExpiryJobs();
  const params = [];
  let where = '1=1';
  if (req.query.status) { params.push(req.query.status); where = 'c.status = $1'; }
  const rows = await q(
    `SELECT c.*, u.username, u.full_name, p.name AS package_name, p.price AS package_price,
            pay.status AS payment_status, pay.reference AS payment_reference
       FROM ad_campaigns c JOIN users u ON u.id = c.advertiser_id
       LEFT JOIN ad_packages p ON p.code = c.package_code
       LEFT JOIN payments pay ON pay.kind = 'ad' AND (pay.meta->>'campaign_id')::bigint = c.id
      WHERE ${where} ORDER BY c.created_at DESC LIMIT 200`,
    params
  );
  res.json({ items: rows.rows });
}));

router.patch('/admin/campaigns/:id', requireAuth, requireAdmin, asyncH(async (req, res) => {
  const id = idParam(req);
  const campaign = await one('SELECT * FROM ad_campaigns WHERE id = $1', [id]);
  if (!campaign) throw notFound();
  const status = ['active', 'rejected', 'paused', 'expired'].includes(req.body.status) ? req.body.status : null;
  if (!status) throw bad('Choose a valid campaign status.');
  if (status === 'active' && campaign.status === 'pending_payment') {
    throw bad('The advertising payment must be verified before this campaign can run.');
  }
  const row = await one(
    `UPDATE ad_campaigns SET status = $1, review_note = $2, decided_by = $3,
            approved_at = CASE WHEN $1 = 'active' THEN now() ELSE approved_at END
      WHERE id = $4 RETURNING *`,
    [status, req.body.review_note ? String(req.body.review_note).slice(0, 1000) : null, req.user.id, id]
  );
  await notify(campaign.advertiser_id, 'ads', `Campaign ${status}`,
    status === 'active' ? `"${campaign.name}" is now live.` : `"${campaign.name}" was ${status}. ${req.body.review_note || ''}`.trim(),
    '/app/ads');
  await audit(req.user.id, 'campaign_review', 'ad_campaigns', id, { status });
  res.json({ item: row });
}));

export default router;
