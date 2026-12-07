import express from 'express';
import { one, q, tx, audit, notify } from '../db.js';
import { asyncH, bad, unauthorized } from '../lib/http.js';
import {
  hashPassword, verifyPassword, issueSession, clearSession, requireAuth,
  validateEmail, validatePassword, uniqueUsername, uniqueSlug, firstAdminExists,
  memberships, slugify,
} from '../lib/auth.js';
import { planFor, usageFor } from '../lib/entitlements.js';

const router = express.Router();

export async function mePayload(userId, companyId) {
  const user = await one(
    `SELECT u.id, u.email, u.full_name, u.username, u.role, u.phone, u.country, u.created_at, u.last_login_at,
            p.display_name, p.avatar_url, p.cover_url, p.bio, p.account_type, p.visibility,
            p.website, p.social_links, p.verified, p.verified_until, p.allow_messages, p.allow_comments
       FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = $1`,
    [userId]
  );
  if (!user) throw unauthorized();
  const companies = await memberships(userId);
  const active = companies.find((c) => Number(c.id) === Number(companyId)) || companies[0] || null;
  const plan = active ? await planFor(active.id) : null;
  const usage = active ? await usageFor(active.id) : null;
  const unread = await one('SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL', [userId]);
  return { user, companies, company: active, plan, usage, unread: unread.n };
}

router.post('/register', asyncH(async (req, res) => {
  const email = validateEmail(req.body.email);
  validatePassword(req.body.password);
  const fullName = String(req.body.full_name || '').trim();
  if (fullName.length < 2) throw bad('Enter your full name.');

  const existing = await one('SELECT id FROM users WHERE email = $1', [email]);
  if (existing) throw bad('An account with that email already exists.');

  const passwordHash = await hashPassword(req.body.password);
  const username = await uniqueUsername(req.body.username || fullName || email.split('@')[0]);
  const isFirstAdmin = !(await firstAdminExists());

  const created = await tx(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO users (email, password_hash, full_name, username, role, phone, country)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [email, passwordHash, fullName, username, isFirstAdmin ? 'admin' : 'user',
        req.body.phone ? String(req.body.phone).slice(0, 40) : null,
        (req.body.country || 'ZW').toString().slice(0, 3).toUpperCase()]
    );
    const user = rows[0];
    await client.query(
      `INSERT INTO profiles (user_id, display_name, account_type) VALUES ($1,$2,$3)`,
      [user.id, fullName.slice(0, 80), ['personal', 'creator', 'business'].includes(req.body.account_type) ? req.body.account_type : 'personal']
    );

    const companyName = String(req.body.company_name || '').trim() || `${fullName.split(' ')[0]}'s Workspace`;
    const slug = await uniqueSlug('companies', companyName);
    const industry = String(req.body.industry || 'general').slice(0, 40);
    const companyRes = await client.query(
      `INSERT INTO companies (owner_id, name, slug, industry, country, currency)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [user.id, companyName.slice(0, 120), slug, industry, (req.body.country || 'ZW').toString().slice(0, 3).toUpperCase(),
        (req.body.currency || 'USD').toString().slice(0, 3).toUpperCase()]
    );
    const company = companyRes.rows[0];
    await client.query(
      `INSERT INTO company_members (company_id, user_id, role) VALUES ($1,$2,'owner')`,
      [company.id, user.id]
    );
    await client.query(
      `INSERT INTO subscriptions (company_id, plan_code, cycle, status) VALUES ($1,'free','monthly','active')`,
      [company.id]
    );
    return { user, company };
  });

  await audit(created.user.id, 'register', 'user', created.user.id, { company_id: created.company.id, bootstrap_admin: isFirstAdmin });
  await notify(
    created.user.id, 'welcome', 'Welcome to ICEBACK',
    'Your workspace is ready. Add your first customer or product to get started.', '/app/dashboard'
  );

  issueSession(res, created.user);
  res.status(201).json(await mePayload(created.user.id, created.company.id));
}));

router.post('/login', asyncH(async (req, res) => {
  const email = validateEmail(req.body.email);
  const user = await one('SELECT * FROM users WHERE email = $1', [email]);
  if (!user) throw unauthorized('Email or password is incorrect.');
  if (user.status !== 'active') throw unauthorized('This account has been suspended.');
  const ok = await verifyPassword(String(req.body.password || ''), user.password_hash);
  if (!ok) throw unauthorized('Email or password is incorrect.');

  await q('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
  await audit(user.id, 'login', 'user', user.id, { ip: req.ip });
  issueSession(res, user);
  res.json(await mePayload(user.id, req.body.company_id));
}));

router.post('/logout', (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, asyncH(async (req, res) => {
  res.json(await mePayload(req.user.id, req.query.company_id || req.headers['x-company-id']));
}));

router.patch('/password', requireAuth, asyncH(async (req, res) => {
  validatePassword(req.body.new_password);
  const user = await one('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  const ok = await verifyPassword(String(req.body.current_password || ''), user.password_hash);
  if (!ok) throw bad('Your current password is incorrect.');
  await q('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(req.body.new_password), req.user.id]);
  await audit(req.user.id, 'password_change', 'user', req.user.id);
  res.json({ ok: true });
}));

router.post('/companies', requireAuth, asyncH(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2) throw bad('Enter a workspace name.');
  const owned = await one('SELECT count(*)::int AS n FROM companies WHERE owner_id = $1', [req.user.id]);
  const plan = await planFor((await memberships(req.user.id))[0]?.id);
  if (owned.n >= 1 && !plan.limits?.api_access) {
    throw bad('Your plan includes one workspace. Upgrade to Enterprise to run multiple companies.');
  }
  const slug = await uniqueSlug('companies', name);
  const company = await one(
    `INSERT INTO companies (owner_id, name, slug, industry, country, currency) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.user.id, name.slice(0, 120), slug, String(req.body.industry || 'general').slice(0, 40),
      String(req.body.country || 'ZW').slice(0, 3).toUpperCase(), String(req.body.currency || 'USD').slice(0, 3).toUpperCase()]
  );
  await q(`INSERT INTO company_members (company_id, user_id, role) VALUES ($1,$2,'owner')`, [company.id, req.user.id]);
  await q(`INSERT INTO subscriptions (company_id, plan_code, cycle, status) VALUES ($1,'free','monthly','active')`, [company.id]);
  await audit(req.user.id, 'create', 'company', company.id, { name: company.name });
  res.status(201).json({ company, slug: slugify(company.name) });
}));

export default router;
