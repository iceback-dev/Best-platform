'use strict';
const express = require('express');
const { db } = require('./db');
const { requireAuth, activeCompany, audit } = require('./auth');
const { planLimits } = require('./plans');
const { providersStatus, createPayment, paymentDto } = require('./payments');

const router = express.Router();

const PLACEMENTS = [
  { code: 'home', label: 'Website homepage' },
  { code: 'app_home', label: 'Mobile app homepage' },
  { code: 'marketplace', label: 'Marketplace' },
  { code: 'directory', label: 'Business directory' },
  { code: 'category', label: 'Category pages' },
  { code: 'feed', label: 'Content feed' },
  { code: 'search', label: 'Sponsored search' },
  { code: 'ads_section', label: 'Advertising section' },
];
const PLACEMENT_CODES = PLACEMENTS.map((p) => p.code);

const nowIso = () => new Date().toISOString();
const str = (v, max = 500) => String(v == null ? '' : v).trim().slice(0, max);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

function sqlTime(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function imageValue(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  if (/^https?:\/\/[^\s]+$/i.test(s) && s.length <= 1200) return s;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(s) && s.length <= 900000) return s;
  return null;
}

function safeDestination(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  if (/^https?:\/\/[^\s]+$/i.test(s) && s.length <= 600) return s;
  if (/^(tel|mailto):[^\s]+$/i.test(s) && s.length <= 600) return s;
  return undefined;
}

function notify(userId, title, body) {
  db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)').run(userId, title, body || null);
}

function countOne(sql, ...params) {
  const row = db.prepare(sql).get(...params);
  return row ? row.n : 0;
}

function packageRow(code) {
  return db.prepare('SELECT * FROM ad_packages WHERE code = ? AND active = 1').get(String(code || ''));
}

function packageDto(p) {
  return {
    code: p.code, name: p.name, price: p.price, days: p.days,
    placements: JSON.parse(p.placements_json || '[]'),
    campaignLimit: p.campaign_limit, creativeLimit: p.creative_limit,
    budgetMax: p.budget_max, cpc: p.cpc,
    features: JSON.parse(p.features_json || '[]'), active: !!p.active,
  };
}

function statsFor(ids) {
  const map = {};
  if (!ids.length) return map;
  const placeholders = ids.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT campaign_id,
              SUM(CASE WHEN kind = 'impression' THEN 1 ELSE 0 END) AS impressions,
              SUM(CASE WHEN kind = 'click' THEN 1 ELSE 0 END) AS clicks,
              COUNT(DISTINCT CASE WHEN kind = 'impression' AND visitor IS NOT NULL THEN visitor END) AS reach
         FROM ad_events WHERE campaign_id IN (${placeholders}) GROUP BY campaign_id`
    )
    .all(...ids);
  for (const r of rows) map[r.campaign_id] = { impressions: r.impressions || 0, clicks: r.clicks || 0, reach: r.reach || 0 };
  return map;
}

function campaignDto(c, stats, pkg) {
  const s = stats[c.id] || { impressions: 0, clicks: 0, reach: 0 };
  const spend = Math.round(s.clicks * (pkg ? pkg.cpc : 0) * 100) / 100;
  return {
    id: c.id, name: c.name, headline: c.headline, description: c.description || '',
    creative: c.creative || null, destination: c.destination || '', targetAudience: c.target_audience || '',
    placements: JSON.parse(c.placements || '[]'), budget: c.budget,
    status: c.status, paymentStatus: c.payment_status, reviewNote: c.review_note || '',
    startAt: c.start_at, endAt: c.end_at, createdAt: c.created_at,
    packageCode: c.package_code, packageName: pkg ? pkg.name : c.package_code,
    impressions: s.impressions, clicks: s.clicks, reach: s.reach,
    spend, budgetRemaining: Math.max(0, Math.round((c.budget - spend) * 100) / 100),
    ctr: s.impressions ? Math.round((s.clicks / s.impressions) * 10000) / 100 : 0,
    daysLeft: c.end_at ? Math.max(0, Math.ceil((new Date(`${c.end_at.replace(' ', 'T')}Z`).getTime() - Date.now()) / 864e5)) : null,
  };
}

function sweepAds() {
  db.prepare("UPDATE ad_campaigns SET status = 'expired' WHERE status IN ('active', 'approved', 'pending') AND end_at IS NOT NULL AND end_at <= datetime('now')").run();
  const due = db.prepare("SELECT * FROM ad_campaigns WHERE status = 'approved' AND payment_status = 'confirmed' AND (start_at IS NULL OR start_at <= datetime('now'))").all();
  for (const c of due) {
    const pkg = db.prepare('SELECT cpc FROM ad_packages WHERE code = ?').get(c.package_code);
    const clicks = countOne("SELECT COUNT(*) AS n FROM ad_events WHERE campaign_id = ? AND kind = 'click'", c.id);
    const spend = clicks * (pkg ? pkg.cpc : 0);
    db.prepare("UPDATE ad_campaigns SET status = ? WHERE id = ?").run(spend >= c.budget ? 'expired' : 'active', c.id);
  }
  const active = db.prepare("SELECT * FROM ad_campaigns WHERE status = 'active'").all();
  for (const c of active) {
    const pkg = db.prepare('SELECT cpc FROM ad_packages WHERE code = ?').get(c.package_code);
    const clicks = countOne("SELECT COUNT(*) AS n FROM ad_events WHERE campaign_id = ? AND kind = 'click'", c.id);
    if (clicks * (pkg ? pkg.cpc : 0) >= c.budget) db.prepare("UPDATE ad_campaigns SET status = 'expired' WHERE id = ?").run(c.id);
  }
}

function validateCampaign(body, pkg, existing) {
  const name = str(body.name, 120);
  const headline = str(body.headline, 120);
  const description = str(body.description, 300);
  if (!name) return { error: 'Give the campaign a name.' };
  if (!headline) return { error: 'Add a headline for your advertisement.' };
  const destination = safeDestination(body.destination);
  if (destination === undefined) return { error: 'The destination must be an https:// link, tel: or mailto: address.' };
  const requested = Array.isArray(body.placements) ? body.placements.filter((p) => PLACEMENT_CODES.includes(p)) : [];
  const allowed = JSON.parse(pkg.placements_json || '[]');
  const placements = requested.filter((p) => allowed.includes(p));
  if (!placements.length) return { error: `Choose at least one placement included in ${pkg.name}.` };
  const budget = Math.round(num(body.budget) * 100) / 100;
  if (budget <= 0) return { error: 'Set a campaign budget above zero.' };
  if (pkg.budget_max > 0 && budget > pkg.budget_max) return { error: `${pkg.name} allows a maximum budget of $${pkg.budget_max}.` };
  const start = body.startAt ? new Date(body.startAt) : new Date();
  if (Number.isNaN(start.getTime())) return { error: 'Choose a valid start date.' };
  const end = body.endAt ? new Date(body.endAt) : new Date(start.getTime() + pkg.days * 864e5);
  if (Number.isNaN(end.getTime()) || end <= start) return { error: 'The end date must be after the start date.' };
  if (end.getTime() - start.getTime() > pkg.days * 864e5 + 864e5) {
    return { error: `${pkg.name} runs for up to ${pkg.days} days. Choose an end date within that window.` };
  }
  const creative = body.creative === null ? null : imageValue(body.creative);
  return {
    values: {
      name, headline, description, destination: destination || null, placements,
      budget, startAt: sqlTime(start), endAt: sqlTime(end), creative,
      targetAudience: str(body.targetAudience, 200),
      packageCode: pkg.code,
    },
  };
}

/* ------------------------------ ad packages ------------------------------ */

router.get('/ad-packages', (_req, res) => {
  const rows = db.prepare('SELECT * FROM ad_packages WHERE active = 1 ORDER BY sort').all();
  res.json({ packages: rows.map(packageDto), placements: PLACEMENTS });
});

/* ------------------------------ campaigns -------------------------------- */

router.get('/ads/mine', requireAuth, (req, res) => {
  sweepAds();
  const rows = db.prepare('SELECT * FROM ad_campaigns WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  const stats = statsFor(rows.map((r) => r.id));
  const packages = Object.fromEntries(db.prepare('SELECT * FROM ad_packages').all().map((p) => [p.code, p]));
  const campaigns = rows.map((c) => campaignDto(c, stats, packages[c.package_code]));
  const active = campaigns.filter((c) => c.status === 'active');
  const paid = db.prepare("SELECT COALESCE(SUM(amount),0) AS v FROM payments WHERE user_id = ? AND kind = 'ad' AND status = 'confirmed'").get(req.user.id).v;
  const totals = campaigns.reduce((acc, c) => {
    acc.impressions += c.impressions; acc.clicks += c.clicks; acc.reach += c.reach; acc.spend += c.spend;
    if (['pending', 'approved', 'active'].includes(c.status)) acc.remaining += c.budgetRemaining;
    return acc;
  }, { impressions: 0, clicks: 0, reach: 0, spend: 0, remaining: 0 });
  const payments = db.prepare("SELECT * FROM payments WHERE user_id = ? AND kind = 'ad' ORDER BY id DESC").all(req.user.id).map(paymentDto);
  const company = activeCompany(req.user.id);
  const plan = company ? planLimits(company.id) : planLimits(null);
  res.json({
    campaigns,
    summary: {
      total: campaigns.length,
      active: active.length,
      pending: campaigns.filter((c) => c.status === 'pending').length,
      rejected: campaigns.filter((c) => c.status === 'rejected').length,
      expired: campaigns.filter((c) => c.status === 'expired').length,
      paid: Math.round(paid * 100) / 100,
      impressions: totals.impressions, clicks: totals.clicks, reach: totals.reach,
      spend: Math.round(totals.spend * 100) / 100,
      remaining: Math.round(totals.remaining * 100) / 100,
      ctr: totals.impressions ? Math.round((totals.clicks / totals.impressions) * 10000) / 100 : 0,
    },
    payments,
    plan: { code: plan.code, name: plan.name, limits: plan.limits },
  });
});

router.post('/ads', requireAuth, (req, res) => {
  const pkg = packageRow(req.body && req.body.packageCode);
  if (!pkg) return res.status(404).json({ error: 'Choose an advertising package.' });
  const company = activeCompany(req.user.id);
  const plan = company ? planLimits(company.id) : planLimits(null);
  const inFlight = countOne("SELECT COUNT(*) AS n FROM ad_campaigns WHERE user_id = ? AND package_code = ? AND status IN ('pending','approved','active')", req.user.id, pkg.code);
  if (pkg.campaign_limit > 0 && inFlight >= pkg.campaign_limit) {
    return res.status(402).json({ error: `${pkg.name} allows ${pkg.campaign_limit} active campaign(s). Renew or upgrade to add more.`, upgrade: true });
  }
  const check = validateCampaign(req.body || {}, pkg);
  if (check.error) return res.status(400).json({ error: check.error });
  const v = check.values;
  const id = Number(
    db
      .prepare(
        `INSERT INTO ad_campaigns (user_id, company_id, package_code, name, headline, description, creative, destination, target_audience, placements, budget, status, payment_status, start_at, end_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 'unpaid', ?, ?)`
      )
      .run(req.user.id, company ? company.id : null, v.packageCode, v.name, v.headline, v.description, v.creative, v.destination, v.targetAudience, JSON.stringify(v.placements), v.budget, v.startAt, v.endAt).lastInsertRowid
  );
  audit(req.user.id, 'ad.create', 'ad_campaigns', id, { package: v.packageCode });
  const row = db.prepare('SELECT * FROM ad_campaigns WHERE id = ?').get(id);
  res.status(201).json({ campaign: campaignDto(row, {}, pkg) });
});

router.patch('/ads/:id', requireAuth, (req, res) => {
  const campaign = db.prepare('SELECT * FROM ad_campaigns WHERE id = ?').get(Number(req.params.id));
  if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });
  if (campaign.user_id !== req.user.id) return res.status(403).json({ error: 'You can only edit your own campaigns.' });
  if (!['draft', 'rejected'].includes(campaign.status)) return res.status(400).json({ error: 'Only draft or rejected campaigns can be edited. Contact support to change a live campaign.' });
  const pkg = packageRow(campaign.package_code);
  if (!pkg) return res.status(400).json({ error: 'This advertising package is no longer available.' });
  const check = validateCampaign({ ...req.body, packageCode: pkg.code }, pkg);
  if (check.error) return res.status(400).json({ error: check.error });
  const v = check.values;
  db.prepare(
    `UPDATE ad_campaigns SET name = ?, headline = ?, description = ?, creative = ?, destination = ?, target_audience = ?,
       placements = ?, budget = ?, start_at = ?, end_at = ?, status = 'draft', review_note = NULL, updated_at = datetime('now')
     WHERE id = ?`
  ).run(v.name, v.headline, v.description, v.creative, v.destination, v.targetAudience, JSON.stringify(v.placements), v.budget, v.startAt, v.endAt, campaign.id);
  const row = db.prepare('SELECT * FROM ad_campaigns WHERE id = ?').get(campaign.id);
  res.json({ campaign: campaignDto(row, {}, pkg) });
});

router.post('/ads/:id/submit', requireAuth, (req, res) => {
  const campaign = db.prepare('SELECT * FROM ad_campaigns WHERE id = ?').get(Number(req.params.id));
  if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });
  if (campaign.user_id !== req.user.id) return res.status(403).json({ error: 'You can only submit your own campaigns.' });
  if (!['draft', 'rejected'].includes(campaign.status)) return res.status(400).json({ error: 'This campaign has already been submitted.' });
  const pkg = packageRow(campaign.package_code);
  if (!pkg) return res.status(400).json({ error: 'This advertising package is no longer available.' });
  const company = activeCompany(req.user.id);
  const plan = company ? planLimits(company.id) : planLimits(null);
  const live = countOne("SELECT COUNT(*) AS n FROM ad_campaigns WHERE user_id = ? AND status IN ('pending','approved','active')", req.user.id);
  const cap = plan.limits.ads_active;
  if (cap >= 0 && live >= cap) {
    return res.status(402).json({
      error: cap === 0
        ? `Advertising needs a paid package. Your ${plan.name} plan allows ${cap} active campaigns. Choose a package below to start.`
        : `Your ${plan.name} plan allows ${cap} active campaigns. Upgrade or wait for one to expire.`,
      upgrade: true,
    });
  }
  let payment = null;
  let paymentStatus = 'confirmed';
  if (pkg.price > 0) {
    paymentStatus = 'pending';
    const existing = db.prepare("SELECT * FROM payments WHERE entity = 'ad_campaign' AND entity_id = ? AND status = 'pending'").get(campaign.id);
    payment = existing ? paymentDto(existing) : createPayment({
      userId: req.user.id, kind: 'ad', amount: pkg.price, entity: 'ad_campaign', entityId: campaign.id,
      note: `${pkg.name} — ${campaign.name}`,
    });
  }
  db.prepare("UPDATE ad_campaigns SET status = 'pending', payment_status = ?, updated_at = datetime('now') WHERE id = ?").run(paymentStatus, campaign.id);
  audit(req.user.id, 'ad.submit', 'ad_campaigns', campaign.id, { package: pkg.code, amount: pkg.price });
  for (const admin of db.prepare("SELECT id FROM users WHERE role = 'admin'").all()) {
    notify(admin.id, 'Advertisement awaiting review', `${req.user.name} submitted "${campaign.name}" (${pkg.name}).`);
  }
  res.json({
    ok: true,
    status: 'pending',
    paymentStatus,
    payment,
    package: packageDto(pkg),
    expiryDate: campaign.end_at,
    note: pkg.price > 0
      ? `Campaign submitted. Pay $${pkg.price.toFixed(2)} using reference ${payment ? payment.reference : 'on your payments page'}. It goes live only after the payment is confirmed and an administrator approves the creative.`
      : 'Campaign submitted for review.',
  });
});

/* -------------------------------- serving -------------------------------- */

router.get('/ads/serve', (req, res) => {
  sweepAds();
  const placement = str(req.query.placement, 30);
  if (!PLACEMENT_CODES.includes(placement)) return res.json({ campaign: null });
  const viewerId = req.user ? req.user.id : null;
  const visitor = str(req.query.visitor, 60) || null;
  const rows = db
    .prepare(
      `SELECT c.*, p.cpc, p.name AS package_name FROM ad_campaigns c JOIN ad_packages p ON p.code = c.package_code
        WHERE c.status = 'active' AND c.payment_status = 'confirmed'
          AND (c.start_at IS NULL OR c.start_at <= datetime('now'))
          AND (c.end_at IS NULL OR c.end_at > datetime('now'))
          AND c.placements LIKE ? ORDER BY RANDOM() LIMIT 8`
    )
    .all(`%"${placement}"%`);
  for (const row of rows) {
    if (viewerId && row.user_id === viewerId) continue;
    const clicks = countOne("SELECT COUNT(*) AS n FROM ad_events WHERE campaign_id = ? AND kind = 'click'", row.id);
    if (clicks * row.cpc >= row.budget) {
      db.prepare("UPDATE ad_campaigns SET status = 'expired' WHERE id = ?").run(row.id);
      continue;
    }
    db.prepare("INSERT INTO ad_events (campaign_id, kind, visitor) VALUES (?, 'impression', ?)").run(row.id, visitor);
    const advertiser = db.prepare('SELECT display_name, username FROM profiles WHERE user_id = ?').get(row.user_id);
    return res.json({
      campaign: {
        id: row.id, headline: row.headline, description: row.description || '', creative: row.creative || null,
        destination: row.destination || '', label: 'Sponsored',
        advertiser: advertiser ? { displayName: advertiser.display_name, username: advertiser.username } : null,
      },
    });
  }
  res.json({ campaign: null });
});

router.post('/ads/:id/click', (req, res) => {
  const campaign = db.prepare('SELECT * FROM ad_campaigns WHERE id = ?').get(Number(req.params.id));
  if (!campaign) return res.status(404).json({ error: 'Campaign not found.' });
  if (campaign.status !== 'active') return res.status(400).json({ error: 'This advertisement is no longer active.' });
  db.prepare("INSERT INTO ad_events (campaign_id, kind, visitor) VALUES (?, 'click', ?)").run(campaign.id, str(req.body && req.body.visitor, 60) || null);
  res.json({ ok: true, destination: campaign.destination || null });
});

/* ---------------------------- creative studio ---------------------------- */

function creativeDto(r) {
  return {
    id: r.id, title: r.title, template: r.template, headline: r.headline || '', subtext: r.subtext || '',
    cta: r.cta || '', contact: r.contact || '', brandColor: r.brand_color, accentColor: r.accent_color,
    logo: r.logo || null, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

router.get('/creative', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM ad_creatives WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  res.json(rows.map(creativeDto));
});

router.post('/creative', requireAuth, (req, res) => {
  const body = req.body || {};
  const title = str(body.title, 120) || 'Untitled design';
  const headline = str(body.headline, 120);
  if (!headline) return res.status(400).json({ error: 'Add a headline for the design.' });
  const company = activeCompany(req.user.id);
  const plan = company ? planLimits(company.id) : planLimits(null);
  const color = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : fallback);
  const values = [
    title, str(body.template, 30) || 'bold', headline, str(body.subtext, 200), str(body.cta, 40),
    str(body.contact, 160), color(body.brandColor, '#3b7bff'), color(body.accentColor, '#a855f7'),
    imageValue(body.logo), ['draft', 'final'].includes(body.status) ? body.status : 'draft',
  ];
  const existing = body.id ? db.prepare('SELECT * FROM ad_creatives WHERE id = ? AND user_id = ?').get(Number(body.id), req.user.id) : null;
  if (existing) {
    db.prepare(
      `UPDATE ad_creatives SET title = ?, template = ?, headline = ?, subtext = ?, cta = ?, contact = ?, brand_color = ?, accent_color = ?, logo = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(...values, existing.id);
    return res.json({ design: creativeDto(db.prepare('SELECT * FROM ad_creatives WHERE id = ?').get(existing.id)) });
  }
  const used = countOne('SELECT COUNT(*) AS n FROM ad_creatives WHERE user_id = ?', req.user.id);
  if (plan.limits.creatives >= 0 && used >= plan.limits.creatives) {
    return res.status(402).json({ error: `Your ${plan.name} plan stores ${plan.limits.creatives} designs. Delete one or upgrade.`, upgrade: true });
  }
  const id = Number(
    db.prepare(
      'INSERT INTO ad_creatives (user_id, title, template, headline, subtext, cta, contact, brand_color, accent_color, logo, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(req.user.id, ...values).lastInsertRowid
  );
  audit(req.user.id, 'creative.save', 'ad_creatives', id);
  res.status(201).json({ design: creativeDto(db.prepare('SELECT * FROM ad_creatives WHERE id = ?').get(id)) });
});

router.delete('/creative/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT id FROM ad_creatives WHERE id = ? AND user_id = ?').get(Number(req.params.id), req.user.id);
  if (!row) return res.status(404).json({ error: 'Design not found.' });
  db.prepare('DELETE FROM ad_creatives WHERE id = ?').run(row.id);
  res.json({ ok: true });
});

const COPY = {
  en: {
    sale: ['Hurry — our biggest sale is on', 'Save more this week only', 'Everything must go'],
    launch: ['Something new has arrived', 'Introducing our latest', 'Be the first to try it'],
    event: ['You are invited', 'Save the date', 'Join us — everyone is welcome'],
    hiring: ['We are hiring', 'Join our growing team', 'Your next opportunity is here'],
    service: ['Professional service you can trust', 'We come to you', 'Quality work, fair price'],
    product: ['Now available in store', 'Get yours today', 'Fresh stock just landed'],
    cta: 'Shop now', caption: 'Quality you can trust. Visit us today and see the difference.',
  },
  sn: {
    sale: ['Kurumidzai — mutengo wakaderera', 'Chengetedzai vhiki ino', 'Zvinhu zvese zvinotengeswa'],
    launch: ['Chinhu chitsva chasvika', 'Tinokupa chitsva', 'Iva wekutanga kuedza'],
    event: ['Muri kukokwa', 'Chengetedzai zuva', 'Huyai tese'],
    hiring: ['Tiri kutsvaga vanhu', 'Joinha timu yedu', 'Mukana wako wasvika'],
    service: ['Basa rakanaka rine chivimbo', 'Tinouya kwauri', 'Mutengo wakanaka'],
    product: ['Zvavepo muchitoro', 'Torai zvako nhasi', 'Zvitsva zvasvika'],
    cta: 'Uyai nhasi', caption: 'Hunhu hwakanaka, mutengo wakanaka. Huyai kuzotenga nhasi.',
  },
  nd: {
    sale: ['Phangisani — intengo yehlile', 'Gcinani iviki leli', 'Konke kuyathengiswa'],
    launch: ['Into entsha ifikile', 'Siyakwethula okusha', 'Yiba ngowokuqala ukuzama'],
    event: ['Niyamenywa', 'Gcinani usuku', 'Wozani nonke'],
    hiring: ['Siyaqasha', 'Joyinani iqembu lethu', 'Ithuba lakho lifikile'],
    service: ['Umsebenzi othembekileyo', 'Siza kuwe', 'Intengo enhle'],
    product: ['Sekukhona esitolo', 'Thatha okwakho namhlanje', 'Okutsha kufikile'],
    cta: 'Woza namhlanje', caption: 'Ikhwalithi oyithembayo. Woza uzobona umehluko.',
  },
};

router.post('/creative/suggest', requireAuth, (req, res) => {
  const body = req.body || {};
  const language = COPY[body.language] ? body.language : 'en';
  const goal = COPY[language][body.goal] ? body.goal : 'product';
  const business = str(body.business, 60) || 'Your business';
  const pack = COPY[language];
  const headlines = pack[goal].map((h) => `${h} — ${business}`);
  res.json({
    engine: 'built-in',
    headlines,
    caption: `${business}. ${pack.caption}`,
    cta: pack.cta,
    note: 'Generated by the built-in ICEBACK copy assistant. Edit anything before you publish.',
  });
});

/* -------------------------------- payments ------------------------------- */

router.get('/payments', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM payments WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  res.json(rows.map(paymentDto));
});

router.get('/payments/providers', (_req, res) => {
  res.json(providersStatus());
});

module.exports = { router, sweepAds, statsFor, campaignDto, packageDto, PLACEMENTS, PLACEMENT_CODES };
