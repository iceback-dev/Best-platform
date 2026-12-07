import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { one, q, audit } from '../db.js';
import { ApiError, unauthorized, forbidden, bad } from './http.js';

const COOKIE = 'ib_session';
const SECRET = process.env.SESSION_SECRET;

export function sessionSecretPresent() {
  return !!SECRET;
}

export function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function issueSession(res, user) {
  const token = jwt.sign({ sub: String(user.id), role: user.role }, SECRET, { expiresIn: '30d' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSession(res) {
  res.clearCookie(COOKIE, { path: '/' });
}

async function loadUser(token) {
  const payload = jwt.verify(token, SECRET);
  const user = await one(
    `SELECT u.id, u.email, u.full_name, u.username, u.role, u.phone, u.country, u.status, u.created_at,
            p.display_name, p.avatar_url, p.cover_url, p.bio, p.account_type, p.visibility, p.verified, p.verified_until
       FROM users u LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.id = $1`,
    [payload.sub]
  );
  if (!user || user.status !== 'active') throw unauthorized('Your session is no longer valid.');
  return user;
}

export function optionalAuth(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return next();
  loadUser(token)
    .then((user) => { req.user = user; next(); })
    .catch(() => next());
}

export function requireAuth(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return next(unauthorized());
  loadUser(token)
    .then((user) => { req.user = user; next(); })
    .catch(() => next(unauthorized('Your session has expired. Please sign in again.')));
}

export function requireAdmin(req, _res, next) {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== 'admin') return next(forbidden('Administrator access is required.'));
  next();
}

export async function memberships(userId) {
  return (await q(
    `SELECT c.id, c.name, c.slug, c.industry, c.currency, c.country, m.role
       FROM company_members m JOIN companies c ON c.id = m.company_id
      WHERE m.user_id = $1 ORDER BY c.created_at`,
    [userId]
  )).rows;
}

export async function requireCompany(req, _res, next) {
  try {
    const requested = Number(req.headers['x-company-id'] || req.query.company_id || 0);
    let row;
    if (requested) {
      row = await one(
        `SELECT c.*, m.role AS member_role FROM companies c
           JOIN company_members m ON m.company_id = c.id AND m.user_id = $2
          WHERE c.id = $1`,
        [requested, req.user.id]
      );
    } else {
      row = await one(
        `SELECT c.*, m.role AS member_role FROM companies c
           JOIN company_members m ON m.company_id = c.id AND m.user_id = $1
          ORDER BY c.created_at LIMIT 1`,
        [req.user.id]
      );
    }
    if (!row) throw forbidden('You are not a member of that workspace.');
    if (!['owner', 'admin', 'staff'].includes(row.member_role)) {
      throw forbidden('Your workspace role is read-only.');
    }
    req.company = row;
    next();
  } catch (err) {
    next(err);
  }
}

export async function assertAdminRole(userId) {
  const user = await one('SELECT role FROM users WHERE id = $1', [userId]);
  if (!user || user.role !== 'admin') throw forbidden('Administrator access is required.');
}

export function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export async function uniqueUsername(base) {
  const root = slugify(base).replace(/-/g, '') || 'member';
  for (let i = 0; i < 50; i += 1) {
    const candidate = i === 0 ? root : `${root}${i}`;
    const exists = await one('SELECT 1 FROM users WHERE username = $1', [candidate]);
    if (!exists) return candidate;
  }
  return `${root}${Date.now().toString().slice(-6)}`;
}

export async function uniqueSlug(table, base) {
  const root = slugify(base) || 'workspace';
  for (let i = 0; i < 100; i += 1) {
    const candidate = i === 0 ? root : `${root}-${i}`;
    const exists = await one(`SELECT 1 FROM ${table} WHERE slug = $1`, [candidate]);
    if (!exists) return candidate;
  }
  return `${root}-${Date.now().toString().slice(-6)}`;
}

export async function firstAdminExists() {
  const row = await one("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1");
  return !!row;
}

export async function logAuth(userId, action, meta = {}) {
  await audit(userId, action, 'auth', userId, meta);
}

export function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw bad('Password must be at least 8 characters.');
  }
}

export function validateEmail(email) {
  if (typeof email !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw bad('Enter a valid email address.');
  }
  return email.toLowerCase().trim();
}

export { COOKIE, ApiError };
