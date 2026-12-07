'use strict';
const crypto = require('node:crypto');
const { db } = require('./db');

const SESSION_DAYS = 14;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const candidate = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(candidate, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expires);
  return { token, expires };
}

function destroySession(token) {
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

function sessionCookie(req, res, token, expires) {
  const attrs = [
    `${token ? `iceback_sid=${token}` : 'iceback_sid='}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Expires=${new Date(token ? expires : 0).toUTCString()}`,
  ];
  const https = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (https) attrs.push('Secure');
  res.append('Set-Cookie', attrs.join('; '));
}

function setHttpsMode() { /* cookie security now follows the request protocol */ }

function currentUser(req) {
  const token = readCookie(req, 'iceback_sid');
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.country, u.avatar_hue, u.created_at, s.expires_at
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token = ?`
    )
    .get(token);
  if (!row) return null;
  if (new Date(row.expires_at) < new Date()) {
    destroySession(token);
    return null;
  }
  delete row.expires_at;
  return row;
}

function attachUser(req, _res, next) {
  req.user = currentUser(req);
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' });
  next();
}

/** The company the signed-in user belongs to (their workspace). */
function activeCompany(userId) {
  return db
    .prepare(
      `SELECT c.*, m.role AS member_role
         FROM memberships m JOIN companies c ON c.id = m.company_id
        WHERE m.user_id = ? ORDER BY m.id LIMIT 1`
    )
    .get(userId);
}

/** Ensure the request may act on a company; returns the company or null. */
function companyFor(req, companyId) {
  if (!req.user) return null;
  const row = db
    .prepare(
      `SELECT c.*, m.role AS member_role
         FROM memberships m JOIN companies c ON c.id = m.company_id
        WHERE m.user_id = ? AND c.id = ?`
    )
    .get(req.user.id, Number(companyId));
  return row || null;
}

function audit(actorId, action, entity, entityId, meta) {
  db.prepare('INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta) VALUES (?, ?, ?, ?, ?)').run(
    actorId || null,
    action,
    entity || null,
    entityId || null,
    meta ? JSON.stringify(meta) : null
  );
}

module.exports = {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  sessionCookie,
  readCookie,
  attachUser,
  requireAuth,
  requireAdmin,
  activeCompany,
  companyFor,
  audit,
  setHttpsMode,
};
