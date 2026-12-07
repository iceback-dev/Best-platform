'use strict';
const path = require('node:path');
const express = require('express');
const { db } = require('./db');
const { seed } = require('./seed');
const {
  hashPassword, verifyPassword, createSession, destroySession, sessionCookie, readCookie,
  attachUser, requireAuth, requireAdmin, activeCompany, companyFor, audit, setHttpsMode,
} = require('./auth');
const { detectLanguage, offlineReply, providerReply } = require('./ai');
const { planLimits } = require('./plans');
const { createPayment } = require('./payments');
const social = require('./social');
const ads = require('./ads');
const adminGrowth = require('./admin-growth');

seed();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '3mb' }));
app.use(attachUser);

const api = express.Router();

const now = () => new Date().toISOString();
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const str = (v, max = 500) => String(v == null ? '' : v).trim().slice(0, max);
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone, country: u.country, avatarHue: u.avatar_hue };
}

function enforceLimit(companyId, key, table) {
  const { limits } = planLimits(companyId);
  const cap = limits[key];
  if (cap === undefined || cap < 0) return null;
  const { n } = db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE company_id = ?`).get(companyId);
  if (n >= cap) return `Your ${planLimits(companyId).name} plan allows ${cap} ${key}. Upgrade to add more.`;
  return null;
}

/* ---------------------------------- meta --------------------------------- */

api.get('/health', (_req, res) => res.json({ ok: true, service: 'iceback-api', time: now() }));

api.get('/plans', (_req, res) => {
  const rows = db.prepare('SELECT * FROM plans ORDER BY sort').all();
  res.json(rows.map((p) => ({ ...p, limits: JSON.parse(p.limits_json), features: JSON.parse(p.features_json) })));
});

api.get('/categories', (_req, res) => {
  res.json(db.prepare('SELECT slug, name, group_name AS groupName FROM categories ORDER BY sort').all());
});

api.get('/jobs', (_req, res) => {
  res.json(db.prepare('SELECT * FROM jobs ORDER BY id DESC').all());
});

api.get('/courses', (req, res) => {
  const courses = db.prepare('SELECT * FROM courses ORDER BY id').all();
  if (!req.user) return res.json(courses.map((c) => ({ ...c, progress: 0 })));
  const mine = db.prepare('SELECT course_id, progress FROM enrollments WHERE user_id = ?').all(req.user.id);
  const byId = Object.fromEntries(mine.map((m) => [m.course_id, m.progress]));
  res.json(courses.map((c) => ({ ...c, progress: byId[c.id] || 0 })));
});

api.post('/courses/:id/enroll', requireAuth, (req, res) => {
  const course = db.prepare('SELECT id FROM courses WHERE id = ?').get(Number(req.params.id));
  if (!course) return res.status(404).json({ error: 'Course not found.' });
  db.prepare('INSERT INTO enrollments (user_id, course_id, progress) VALUES (?, ?, 0) ON CONFLICT(user_id, course_id) DO NOTHING').run(req.user.id, course.id);
  res.json({ ok: true });
});

api.post('/courses/:id/progress', requireAuth, (req, res) => {
  const progress = Math.max(0, Math.min(100, Math.round(num(req.body.progress))));
  const row = db.prepare('SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?').get(req.user.id, Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Enrol in the course first.' });
  db.prepare('UPDATE enrollments SET progress = ? WHERE id = ?').run(progress, row.id);
  res.json({ ok: true, progress, certificate: progress >= 100 });
});

/* --------------------------------- auth ---------------------------------- */

api.post('/auth/register', (req, res) => {
  const name = str(req.body.name, 120);
  const email = str(req.body.email, 200).toLowerCase();
  const password = String(req.body.password || '');
  const companyName = str(req.body.company, 140) || `${name.split(' ')[0]}'s Business`;
  const industry = str(req.body.industry, 40) || 'retail';
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return res.status(409).json({ error: 'That email is already registered. Please sign in.' });

  const userId = Number(db.prepare('INSERT INTO users (name, email, password_hash, role, country, avatar_hue) VALUES (?, ?, ?, ?, ?, ?)').run(name, email, hashPassword(password), 'user', str(req.body.country, 4) || 'ZW', 200 + Math.floor(Math.random() * 120)).lastInsertRowid);
  const companyId = Number(db.prepare('INSERT INTO companies (name, industry, currency, owner_id) VALUES (?, ?, ?, ?)').run(companyName, industry, 'USD', userId).lastInsertRowid);
  db.prepare('INSERT INTO memberships (company_id, user_id, role) VALUES (?, ?, ?)').run(companyId, userId, 'owner');
  social.ensureProfile(userId, name);
  const free = db.prepare("SELECT id FROM plans WHERE code = 'free'").get();
  db.prepare("INSERT INTO subscriptions (company_id, plan_id, status, period, amount) VALUES (?, ?, 'active', 'month', 0)").run(companyId, free.id);
  db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)').run(userId, 'Welcome to ICEBACK', 'Your free workspace is ready. Add your first customer to get started.');
  audit(userId, 'auth.register', 'users', userId, { companyId });

  const { token, expires } = createSession(userId);
  sessionCookie(req, res, token, expires);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  res.status(201).json({ user: publicUser(user), company: { id: companyId, name: companyName, industry } });
});

api.post('/auth/login', (req, res) => {
  const email = str(req.body.email, 200).toLowerCase();
  const password = String(req.body.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  const { token, expires } = createSession(user.id);
  sessionCookie(req, res, token, expires);
  audit(user.id, 'auth.login', 'users', user.id);
  res.json({ user: publicUser(user) });
});

api.post('/auth/logout', (req, res) => {
  destroySession(readCookie(req, 'iceback_sid'));
  sessionCookie(req, res, null, null);
  res.json({ ok: true });
});

api.get('/auth/me', (req, res) => {
  if (!req.user) return res.json({ user: null });
  const company = activeCompany(req.user.id);
  res.json({
    user: publicUser(req.user),
    company: company ? { id: company.id, name: company.name, industry: company.industry, currency: company.currency, role: company.member_role } : null,
    subscription: company ? planLimits(company.id) : null,
  });
});

/* ------------------------------ marketplace ------------------------------ */

const listingRow = (l) => ({
  id: l.id, title: l.title, category: l.category_slug, price: l.price, currency: l.currency,
  condition: l.condition, description: l.description, image: l.image, stock: l.stock, status: l.status,
  featured: !!l.featured, rating: l.rating, reviews: l.reviews_count, location: l.location,
  sellerId: l.seller_id, seller: l.seller_name, createdAt: l.created_at,
});

api.get('/marketplace', (req, res) => {
  const q = str(req.query.q, 80).toLowerCase();
  const category = str(req.query.category, 60);
  const sort = str(req.query.sort, 20) || 'recent';
  const min = req.query.min ? num(req.query.min) : null;
  const max = req.query.max ? num(req.query.max) : null;
  const where = ["l.status = 'active'"];
  const params = [];
  if (q) { where.push('(lower(l.title) LIKE ? OR lower(l.description) LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  if (category) { where.push('l.category_slug = ?'); params.push(category); }
  if (min !== null) { where.push('l.price >= ?'); params.push(min); }
  if (max !== null) { where.push('l.price <= ?'); params.push(max); }
  const order = sort === 'price_asc' ? 'l.price ASC' : sort === 'price_desc' ? 'l.price DESC' : sort === 'rating' ? 'l.rating DESC' : 'l.featured DESC, l.id DESC';
  const rows = db.prepare(`SELECT l.*, u.name AS seller_name FROM listings l JOIN users u ON u.id = l.seller_id WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 60`).all(...params);
  res.json(rows.map(listingRow));
});

api.get('/marketplace/mine', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT l.*, u.name AS seller_name FROM listings l JOIN users u ON u.id = l.seller_id WHERE l.seller_id = ? ORDER BY l.id DESC').all(req.user.id);
  res.json(rows.map(listingRow));
});

api.get('/marketplace/:id', (req, res) => {
  const row = db.prepare('SELECT l.*, u.name AS seller_name FROM listings l JOIN users u ON u.id = l.seller_id WHERE l.id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Listing not found.' });
  res.json(listingRow(row));
});

api.post('/marketplace', requireAuth, (req, res) => {
  const title = str(req.body.title, 160);
  const category = str(req.body.category, 60);
  const price = num(req.body.price);
  if (!title || !category || price <= 0) return res.status(400).json({ error: 'Title, category and a price above zero are required.' });
  if (!db.prepare('SELECT slug FROM categories WHERE slug = ?').get(category)) return res.status(400).json({ error: 'Unknown category.' });
  const status = req.user.role === 'admin' ? 'active' : 'pending';
  const id = Number(
    db.prepare('INSERT INTO listings (seller_id, title, category_slug, price, currency, condition, description, stock, status, location) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(req.user.id, title, category, price, 'USD', str(req.body.condition, 20) || 'new', str(req.body.description, 2000), Math.max(1, num(req.body.stock, 1)), status, str(req.body.location, 80)).lastInsertRowid
  );
  audit(req.user.id, 'listing.create', 'listings', id, { status });
  if (status === 'pending') {
    db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)').run(req.user.id, 'Listing submitted for review', `"${title}" is waiting for administrator approval.`);
  }
  res.status(201).json({ id, status });
});

api.patch('/marketplace/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM listings WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Listing not found.' });
  if (row.seller_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'You can only edit your own listings.' });
  db.prepare('UPDATE listings SET title = ?, price = ?, stock = ?, description = ? WHERE id = ?').run(
    str(req.body.title, 160) || row.title, num(req.body.price, row.price), Math.max(0, num(req.body.stock, row.stock)), str(req.body.description, 2000) || row.description, row.id
  );
  res.json({ ok: true });
});

api.delete('/marketplace/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM listings WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Listing not found.' });
  if (row.seller_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'You can only remove your own listings.' });
  db.prepare('DELETE FROM listings WHERE id = ?').run(row.id);
  audit(req.user.id, 'listing.delete', 'listings', row.id);
  res.json({ ok: true });
});

api.post('/orders', requireAuth, wrap(async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ error: 'Your cart is empty.' });
  const method = str(req.body.method, 30) || 'ecocash';
  const prepared = [];
  for (const it of items) {
    const listing = db.prepare("SELECT * FROM listings WHERE id = ? AND status = 'active'").get(Number(it.listingId));
    if (!listing) return res.status(400).json({ error: 'One of the items is no longer available.' });
    const qty = Math.max(1, Math.min(99, Math.round(num(it.qty, 1))));
    if (listing.stock < qty) return res.status(400).json({ error: `Only ${listing.stock} of "${listing.title}" left.` });
    prepared.push({ listing, qty });
  }
  const total = Math.round(prepared.reduce((s, p) => s + p.listing.price * p.qty, 0) * 100) / 100;
  const reference = `IBK-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const orderId = Number(db.prepare("INSERT INTO orders (buyer_id, reference, total, status, method) VALUES (?, ?, ?, 'awaiting_payment', ?)").run(req.user.id, reference, total, method).lastInsertRowid);
  const itemStmt = db.prepare('INSERT INTO order_items (order_id, listing_id, seller_id, title, qty, price) VALUES (?, ?, ?, ?, ?, ?)');
  const stockStmt = db.prepare('UPDATE listings SET stock = stock - ? WHERE id = ?');
  for (const p of prepared) {
    itemStmt.run(orderId, p.listing.id, p.listing.seller_id, p.listing.title, p.qty, p.listing.price);
    stockStmt.run(p.qty, p.listing.id);
  }
  db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)').run(req.user.id, 'Order created — awaiting payment', `Reference ${reference} for $${total.toFixed(2)}. Pay with ${method} and an administrator will confirm it.`);
  audit(req.user.id, 'order.create', 'orders', orderId, { reference, total, method });
  res.status(201).json({ id: orderId, reference, total, status: 'awaiting_payment', method, note: 'No payment has been taken. Complete payment with the reference, then an administrator confirms it.' });
}));

api.get('/orders', requireAuth, (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE buyer_id = ? ORDER BY id DESC').all(req.user.id);
  const items = (id) => db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id);
  res.json(orders.map((o) => ({ ...o, items: items(o.id) })));
});

/* ------------------------------- business -------------------------------- */

function requireCompany(req, res, next) {
  const company = activeCompany(req.user.id);
  if (!company) return res.status(400).json({ error: 'No workspace found for this account.' });
  req.company = company;
  next();
}

api.get('/app/overview', requireAuth, requireCompany, (req, res) => {
  const cid = req.company.id;
  const one = (sql, ...p) => db.prepare(sql).get(cid, ...p);
  const customers = one('SELECT COUNT(*) AS n FROM customers WHERE company_id = ?').n;
  const products = one('SELECT COUNT(*) AS n FROM products WHERE company_id = ?').n;
  const invoices = one('SELECT COUNT(*) AS n FROM invoices WHERE company_id = ?').n;
  const paid = one("SELECT COALESCE(SUM(total),0) AS v FROM invoices WHERE company_id = ? AND status = 'paid'").v;
  const outstanding = one("SELECT COALESCE(SUM(total),0) AS v FROM invoices WHERE company_id = ? AND status IN ('sent','overdue')").v;
  const expenses = one('SELECT COALESCE(SUM(amount),0) AS v FROM expenses WHERE company_id = ?').v;
  const lowStock = db.prepare('SELECT id, name, stock, low_stock AS lowStock FROM products WHERE company_id = ? AND stock <= low_stock ORDER BY stock LIMIT 5').all(cid);
  const recentInvoices = db.prepare(
    `SELECT i.id, i.number, i.total, i.status, i.issue_date AS issueDate, c.name AS customer
       FROM invoices i LEFT JOIN customers c ON c.id = i.customer_id WHERE i.company_id = ? ORDER BY i.id DESC LIMIT 5`
  ).all(cid);
  const monthly = db.prepare(
    `SELECT substr(issue_date,1,7) AS month, SUM(total) AS income FROM invoices
      WHERE company_id = ? AND status = 'paid' GROUP BY month ORDER BY month DESC LIMIT 6`
  ).all(cid).reverse();
  const monthlyExp = db.prepare(
    `SELECT substr(spent_at,1,7) AS month, SUM(amount) AS expense FROM expenses
      WHERE company_id = ? GROUP BY month ORDER BY month DESC LIMIT 6`
  ).all(cid).reverse();
  const expByMonth = Object.fromEntries(monthlyExp.map((m) => [m.month, m.expense]));
  const series = monthly.map((m) => ({ month: m.month, income: Math.round(m.income * 100) / 100, expense: Math.round((expByMonth[m.month] || 0) * 100) / 100 }));
  const notifications = db.prepare('SELECT id, title, body, read, created_at AS createdAt FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 6').all(req.user.id);

  res.json({
    company: { id: req.company.id, name: req.company.name, industry: req.company.industry, currency: req.company.currency },
    kpis: {
      customers, products, invoices,
      revenue: Math.round(paid * 100) / 100,
      outstanding: Math.round(outstanding * 100) / 100,
      expenses: Math.round(expenses * 100) / 100,
      profit: Math.round((paid - expenses) * 100) / 100,
    },
    lowStock, recentInvoices, series, notifications,
    subscription: planLimits(cid),
  });
});

api.get('/app/customers', requireAuth, requireCompany, (req, res) => {
  res.json(db.prepare('SELECT id, name, phone, email, notes, created_at AS createdAt FROM customers WHERE company_id = ? ORDER BY name').all(req.company.id));
});

api.post('/app/customers', requireAuth, requireCompany, (req, res) => {
  const name = str(req.body.name, 140);
  if (!name) return res.status(400).json({ error: 'Customer name is required.' });
  const blocked = enforceLimit(req.company.id, 'customers', 'customers');
  if (blocked) return res.status(402).json({ error: blocked, upgrade: true });
  const id = Number(db.prepare('INSERT INTO customers (company_id, name, phone, email, notes) VALUES (?, ?, ?, ?, ?)').run(req.company.id, name, str(req.body.phone, 40), str(req.body.email, 160), str(req.body.notes, 600)).lastInsertRowid);
  audit(req.user.id, 'customer.create', 'customers', id);
  res.status(201).json({ id });
});

api.patch('/app/customers/:id', requireAuth, requireCompany, (req, res) => {
  const row = db.prepare('SELECT * FROM customers WHERE id = ? AND company_id = ?').get(Number(req.params.id), req.company.id);
  if (!row) return res.status(404).json({ error: 'Customer not found.' });
  db.prepare('UPDATE customers SET name = ?, phone = ?, email = ?, notes = ? WHERE id = ?').run(
    str(req.body.name, 140) || row.name, str(req.body.phone, 40), str(req.body.email, 160), str(req.body.notes, 600), row.id
  );
  res.json({ ok: true });
});

api.delete('/app/customers/:id', requireAuth, requireCompany, (req, res) => {
  const row = db.prepare('SELECT id FROM customers WHERE id = ? AND company_id = ?').get(Number(req.params.id), req.company.id);
  if (!row) return res.status(404).json({ error: 'Customer not found.' });
  db.prepare('DELETE FROM customers WHERE id = ?').run(row.id);
  audit(req.user.id, 'customer.delete', 'customers', row.id);
  res.json({ ok: true });
});

api.get('/app/products', requireAuth, requireCompany, (req, res) => {
  res.json(db.prepare('SELECT id, name, sku, category, price, cost, stock, low_stock AS lowStock, unit FROM products WHERE company_id = ? ORDER BY name').all(req.company.id));
});

api.post('/app/products', requireAuth, requireCompany, (req, res) => {
  const name = str(req.body.name, 160);
  if (!name) return res.status(400).json({ error: 'Product name is required.' });
  const blocked = enforceLimit(req.company.id, 'products', 'products');
  if (blocked) return res.status(402).json({ error: blocked, upgrade: true });
  const id = Number(
    db.prepare('INSERT INTO products (company_id, name, sku, category, price, cost, stock, low_stock, unit) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(req.company.id, name, str(req.body.sku, 40), str(req.body.category, 60), num(req.body.price), num(req.body.cost), Math.round(num(req.body.stock)), Math.max(0, Math.round(num(req.body.lowStock, 5))), str(req.body.unit, 12) || 'pcs').lastInsertRowid
  );
  audit(req.user.id, 'product.create', 'products', id);
  res.status(201).json({ id });
});

api.patch('/app/products/:id', requireAuth, requireCompany, (req, res) => {
  const row = db.prepare('SELECT * FROM products WHERE id = ? AND company_id = ?').get(Number(req.params.id), req.company.id);
  if (!row) return res.status(404).json({ error: 'Product not found.' });
  db.prepare('UPDATE products SET name = ?, sku = ?, category = ?, price = ?, cost = ?, stock = ?, low_stock = ? WHERE id = ?').run(
    str(req.body.name, 160) || row.name, str(req.body.sku, 40), str(req.body.category, 60),
    num(req.body.price, row.price), num(req.body.cost, row.cost), Math.round(num(req.body.stock, row.stock)), Math.max(0, Math.round(num(req.body.lowStock, row.low_stock))), row.id
  );
  res.json({ ok: true });
});

api.delete('/app/products/:id', requireAuth, requireCompany, (req, res) => {
  const row = db.prepare('SELECT id FROM products WHERE id = ? AND company_id = ?').get(Number(req.params.id), req.company.id);
  if (!row) return res.status(404).json({ error: 'Product not found.' });
  db.prepare('DELETE FROM products WHERE id = ?').run(row.id);
  res.json({ ok: true });
});

api.get('/app/invoices', requireAuth, requireCompany, (req, res) => {
  const rows = db.prepare(
    `SELECT i.id, i.number, i.status, i.issue_date AS issueDate, i.due_date AS dueDate, i.subtotal, i.tax, i.total, i.customer_id AS customerId, c.name AS customer
       FROM invoices i LEFT JOIN customers c ON c.id = i.customer_id WHERE i.company_id = ? ORDER BY i.id DESC`
  ).all(req.company.id);
  const items = (id) => db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ?').all(id);
  res.json(rows.map((r) => ({ ...r, items: items(r.id).map((i) => ({ description: i.description, qty: i.qty, unitPrice: i.unit_price, lineTotal: i.line_total })) })));
});

api.post('/app/invoices', requireAuth, requireCompany, (req, res) => {
  const items = (Array.isArray(req.body.items) ? req.body.items : []).filter((i) => str(i.description, 200) && num(i.qty) > 0);
  if (!items.length) return res.status(400).json({ error: 'Add at least one line item.' });
  const { limits } = planLimits(req.company.id);
  const thisMonth = db.prepare("SELECT COUNT(*) AS n FROM invoices WHERE company_id = ? AND substr(issue_date,1,7) = ?").get(req.company.id, now().slice(0, 7)).n;
  if (limits.invoices_month >= 0 && thisMonth >= limits.invoices_month) {
    return res.status(402).json({ error: `Your plan allows ${limits.invoices_month} invoices a month. Upgrade to create more.`, upgrade: true });
  }
  const subtotal = Math.round(items.reduce((s, i) => s + num(i.qty) * num(i.unitPrice), 0) * 100) / 100;
  const tax = Math.round(subtotal * 0.15 * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;
  const count = db.prepare('SELECT COUNT(*) AS n FROM invoices WHERE company_id = ?').get(req.company.id).n;
  const number = str(req.body.number, 40) || `INV-${1001 + count}`;
  const id = Number(
    db.prepare('INSERT INTO invoices (company_id, customer_id, number, status, issue_date, due_date, notes, subtotal, tax, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(req.company.id, req.body.customerId ? Number(req.body.customerId) : null, number, 'draft', now().slice(0, 10), str(req.body.dueDate, 10) || null, str(req.body.notes, 600), subtotal, tax, total).lastInsertRowid
  );
  const stmt = db.prepare('INSERT INTO invoice_items (invoice_id, description, qty, unit_price, line_total) VALUES (?, ?, ?, ?, ?)');
  for (const i of items) stmt.run(id, str(i.description, 200), num(i.qty), num(i.unitPrice), Math.round(num(i.qty) * num(i.unitPrice) * 100) / 100);
  audit(req.user.id, 'invoice.create', 'invoices', id, { number, total });
  res.status(201).json({ id, number, subtotal, tax, total });
});

api.patch('/app/invoices/:id', requireAuth, requireCompany, (req, res) => {
  const row = db.prepare('SELECT * FROM invoices WHERE id = ? AND company_id = ?').get(Number(req.params.id), req.company.id);
  if (!row) return res.status(404).json({ error: 'Invoice not found.' });
  const status = str(req.body.status, 20);
  if (!['draft', 'sent', 'paid', 'overdue', 'cancelled'].includes(status)) return res.status(400).json({ error: 'Unknown invoice status.' });
  db.prepare('UPDATE invoices SET status = ? WHERE id = ?').run(status, row.id);
  audit(req.user.id, 'invoice.status', 'invoices', row.id, { status });
  res.json({ ok: true, status });
});

api.get('/app/expenses', requireAuth, requireCompany, (req, res) => {
  res.json(db.prepare('SELECT id, title, category, amount, spent_at AS spentAt FROM expenses WHERE company_id = ? ORDER BY spent_at DESC').all(req.company.id));
});

api.post('/app/expenses', requireAuth, requireCompany, (req, res) => {
  const title = str(req.body.title, 160);
  const amount = num(req.body.amount);
  if (!title || amount <= 0) return res.status(400).json({ error: 'A title and an amount above zero are required.' });
  const id = Number(db.prepare('INSERT INTO expenses (company_id, title, category, amount, spent_at) VALUES (?, ?, ?, ?, ?)').run(req.company.id, title, str(req.body.category, 60) || 'General', amount, str(req.body.spentAt, 10) || now().slice(0, 10)).lastInsertRowid);
  res.status(201).json({ id });
});

api.delete('/app/expenses/:id', requireAuth, requireCompany, (req, res) => {
  const row = db.prepare('SELECT id FROM expenses WHERE id = ? AND company_id = ?').get(Number(req.params.id), req.company.id);
  if (!row) return res.status(404).json({ error: 'Expense not found.' });
  db.prepare('DELETE FROM expenses WHERE id = ?').run(row.id);
  res.json({ ok: true });
});

api.post('/app/password', requireAuth, (req, res) => {
  const current = String(req.body.current || '');
  const next = String(req.body.next || '');
  if (next.length < 8) return res.status(400).json({ error: 'The new password must be at least 8 characters.' });
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!row || !verifyPassword(current, row.password_hash)) return res.status(400).json({ error: 'Your current password is incorrect.' });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), req.user.id);
  // Sign out every other session for this account.
  const token = readCookie(req, 'iceback_sid');
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token <> ?').run(req.user.id, token || '');
  audit(req.user.id, 'auth.password.change', 'users', req.user.id);
  res.json({ ok: true });
});

api.get('/app/activity', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT action, entity, entity_id AS entityId, created_at AS createdAt FROM audit_logs WHERE actor_id = ? ORDER BY id DESC LIMIT 40').all(req.user.id));
});

api.get('/app/notifications', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT id, title, body, read, created_at AS createdAt FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30').all(req.user.id));
});

api.post('/app/notifications/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

api.post('/app/subscription', requireAuth, requireCompany, (req, res) => {
  const plan = db.prepare('SELECT * FROM plans WHERE code = ?').get(str(req.body.planCode, 30));
  if (!plan) return res.status(404).json({ error: 'Plan not found.' });
  if (plan.is_enterprise) return res.status(400).json({ error: 'Enterprise pricing is arranged with our team. Contact +263 78 837 7887.' });
  const period = req.body.period === 'year' ? 'year' : 'month';
  const amount = period === 'year' ? plan.price_year : plan.price_month;
  const renews = new Date(Date.now() + (period === 'year' ? 365 : 30) * 864e5).toISOString().slice(0, 10);
  db.prepare('UPDATE subscriptions SET plan_id = ?, period = ?, amount = ?, status = ?, renews_at = ? WHERE company_id = ?').run(
    plan.id, period, amount, amount > 0 ? 'pending_payment' : 'active', renews, req.company.id
  );
  let payment = null;
  if (amount > 0) {
    db.prepare("UPDATE payments SET status = 'rejected' WHERE entity = 'company' AND entity_id = ? AND kind = 'subscription' AND status = 'pending'").run(req.company.id);
    payment = createPayment({ userId: req.user.id, kind: 'subscription', amount, entity: 'company', entityId: req.company.id, note: `${plan.name} (${period})` });
  }
  audit(req.user.id, 'subscription.change', 'subscriptions', req.company.id, { plan: plan.code, period, amount });
  db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)').run(
    req.user.id, amount > 0 ? 'Plan change awaiting payment' : 'Plan updated',
    amount > 0 ? `${plan.name} (${period}) is $${amount}. Pay with reference ${payment.reference} — an administrator confirms it and no card is charged automatically.` : `You are now on the ${plan.name} plan.`
  );
  res.json({ ok: true, plan: plan.code, period, amount, status: amount > 0 ? 'pending_payment' : 'active', payment });
});

api.get('/app/search', requireAuth, requireCompany, (req, res) => {
  const q = str(req.query.q, 60);
  if (!q) return res.json({ customers: [], products: [], invoices: [] });
  const like = `%${q.toLowerCase()}%`;
  const customers = db.prepare('SELECT id, name, phone FROM customers WHERE company_id = ? AND lower(name) LIKE ? LIMIT 5').all(req.company.id, like)
    .map((c) => ({ id: c.id, label: c.name, meta: c.phone || 'customer', href: '/app/customers' }));
  const products = db.prepare('SELECT id, name, stock FROM products WHERE company_id = ? AND lower(name) LIKE ? LIMIT 5').all(req.company.id, like)
    .map((p) => ({ id: p.id, label: p.name, meta: `${p.stock} in stock`, href: '/app/products' }));
  const invoices = db.prepare('SELECT id, number, total FROM invoices WHERE company_id = ? AND lower(number) LIKE ? LIMIT 5').all(req.company.id, like)
    .map((i) => ({ id: i.id, label: i.number, meta: `$${Number(i.total).toFixed(2)}`, href: '/app/invoices' }));
  res.json({ customers, products, invoices });
});

api.get('/app/reports', requireAuth, requireCompany, (req, res) => {
  const cid = req.company.id;
  const income = db.prepare("SELECT substr(issue_date,1,7) AS month, SUM(total) AS v FROM invoices WHERE company_id = ? AND status='paid' GROUP BY month ORDER BY month DESC LIMIT 6").all(cid).reverse();
  const expense = db.prepare('SELECT substr(spent_at,1,7) AS month, SUM(amount) AS v FROM expenses WHERE company_id = ? GROUP BY month ORDER BY month DESC LIMIT 6').all(cid).reverse();
  const expMap = Object.fromEntries(expense.map((e) => [e.month, e.v]));
  res.json(income.map((i) => ({ month: i.month, income: Math.round(i.v * 100) / 100, expense: Math.round((expMap[i.month] || 0) * 100) / 100, profit: Math.round((i.v - (expMap[i.month] || 0)) * 100) / 100 })));
});

/* ---------------------------------- AI ----------------------------------- */

function aiQuota(userId, companyId) {
  const { limits, name } = planLimits(companyId);
  const today = db.prepare(
    "SELECT COUNT(*) AS n FROM ai_messages m JOIN ai_conversations c ON c.id = m.conversation_id WHERE c.user_id = ? AND m.role = 'user' AND substr(m.created_at,1,10) = ?"
  ).get(userId, now().slice(0, 10)).n;
  const month = db.prepare(
    "SELECT COUNT(*) AS n FROM ai_messages m JOIN ai_conversations c ON c.id = m.conversation_id WHERE c.user_id = ? AND m.role = 'user' AND substr(m.created_at,1,7) = ?"
  ).get(userId, now().slice(0, 7)).n;
  return { usedToday: today, usedMonth: month, dayLimit: limits.ai_day, monthLimit: limits.ai_month, plan: name };
}

api.get('/ai/conversations', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT id, title, language, created_at AS createdAt FROM ai_conversations WHERE user_id = ? ORDER BY id DESC LIMIT 40').all(req.user.id));
});

api.post('/ai/conversations', requireAuth, (req, res) => {
  const id = Number(db.prepare('INSERT INTO ai_conversations (user_id, title, language) VALUES (?, ?, ?)').run(req.user.id, str(req.body.title, 120) || 'New conversation', str(req.body.language, 5) || 'en').lastInsertRowid);
  res.status(201).json({ id });
});

api.get('/ai/conversations/:id', requireAuth, (req, res) => {
  const conv = db.prepare('SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?').get(Number(req.params.id), req.user.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
  const messages = db.prepare('SELECT id, role, content, language, created_at AS createdAt FROM ai_messages WHERE conversation_id = ? ORDER BY id').all(conv.id);
  res.json({ conversation: { id: conv.id, title: conv.title, language: conv.language }, messages, quota: aiQuota(req.user.id, activeCompany(req.user.id)?.id) });
});

api.delete('/ai/conversations/:id', requireAuth, (req, res) => {
  const conv = db.prepare('SELECT id FROM ai_conversations WHERE id = ? AND user_id = ?').get(Number(req.params.id), req.user.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
  db.prepare('DELETE FROM ai_conversations WHERE id = ?').run(conv.id);
  res.json({ ok: true });
});

api.post('/ai/chat', requireAuth, wrap(async (req, res) => {
  const text = str(req.body.message, 4000);
  if (!text) return res.status(400).json({ error: 'Please type or say something first.' });
  const company = activeCompany(req.user.id);
  const quota = aiQuota(req.user.id, company?.id);
  if (quota.dayLimit >= 0 && quota.usedToday >= quota.dayLimit) {
    return res.status(402).json({ error: `You have used all ${quota.dayLimit} AI questions on the ${quota.plan} plan for today. Upgrade for more.`, upgrade: true, quota });
  }
  if (quota.monthLimit >= 0 && quota.usedMonth >= quota.monthLimit) {
    return res.status(402).json({ error: `You have used all ${quota.monthLimit} AI questions on the ${quota.plan} plan this month.`, upgrade: true, quota });
  }

  let convId = req.body.conversationId ? Number(req.body.conversationId) : null;
  if (convId) {
    const owned = db.prepare('SELECT id FROM ai_conversations WHERE id = ? AND user_id = ?').get(convId, req.user.id);
    if (!owned) convId = null;
  }
  if (!convId) {
    convId = Number(db.prepare('INSERT INTO ai_conversations (user_id, title, language) VALUES (?, ?, ?)').run(req.user.id, text.slice(0, 70), detectLanguage(text)).lastInsertRowid);
  }

  const requested = str(req.body.language, 5);
  const SUPPORTED = ['en', 'sn', 'nd', 'sw', 'fr', 'pt', 'es'];
  const language = SUPPORTED.includes(requested) ? requested : detectLanguage(text);
  db.prepare("INSERT INTO ai_messages (conversation_id, role, content, language) VALUES (?, 'user', ?, ?)").run(convId, text, language);

  const history = db.prepare('SELECT role, content FROM ai_messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 10').all(convId).reverse();
  let reply = null;
  let engine = 'offline';
  if (process.env.OPENAI_API_KEY) {
    reply = await providerReply({ text, language, history: history.slice(0, -1) });
    if (reply) engine = 'provider';
  }
  let business = null;
  if (company) {
    business = {
      name: company.name,
      customers: db.prepare('SELECT COUNT(*) AS n FROM customers WHERE company_id = ?').get(company.id).n,
      products: db.prepare('SELECT COUNT(*) AS n FROM products WHERE company_id = ?').get(company.id).n,
      invoices: db.prepare('SELECT COUNT(*) AS n FROM invoices WHERE company_id = ?').get(company.id).n,
    };
  }
  if (!reply) reply = offlineReply({ text, language, business });

  db.prepare("INSERT INTO ai_messages (conversation_id, role, content, language) VALUES (?, 'assistant', ?, ?)").run(convId, reply, language);
  db.prepare('UPDATE ai_conversations SET language = ? WHERE id = ?').run(language, convId);
  const next = aiQuota(req.user.id, company?.id);
  res.json({ conversationId: convId, reply, language, engine, quota: { ...next, usedToday: next.usedToday } });
}));

/* -------------------------------- support -------------------------------- */

api.post('/support', (req, res) => {
  const name = str(req.body.name, 120);
  const email = str(req.body.email, 200);
  const subject = str(req.body.subject, 160);
  const message = str(req.body.message, 4000);
  if (!name || !email || !message) return res.status(400).json({ error: 'Name, email and message are required.' });
  const id = Number(db.prepare('INSERT INTO tickets (user_id, name, email, subject, message) VALUES (?, ?, ?, ?, ?)').run(req.user?.id || null, name, email, subject || 'Website enquiry', message).lastInsertRowid);
  res.status(201).json({ id, note: 'Message received. Our team replies within one business day.' });
});

api.get('/contact', (_req, res) => {
  res.json({
    phone: '+263 78 837 7887',
    phoneRaw: '263788377887',
    whatsapp: 'https://wa.me/263788377887',
    email: 'hello@iceback.co.zw',
    hours: 'Monday to Friday, 08:00 – 17:00 (CAT)',
    address: 'Harare, Zimbabwe — serving Africa and the world',
  });
});

/* --------------------------------- admin --------------------------------- */

api.get('/admin/overview', requireAdmin, (_req, res) => {
  const one = (sql) => db.prepare(sql).get().n;
  res.json({
    users: one('SELECT COUNT(*) AS n FROM users'),
    companies: one('SELECT COUNT(*) AS n FROM companies'),
    listings: one("SELECT COUNT(*) AS n FROM listings WHERE status = 'active'"),
    pendingListings: one("SELECT COUNT(*) AS n FROM listings WHERE status = 'pending'"),
    orders: one('SELECT COUNT(*) AS n FROM orders'),
    revenue: Math.round(one("SELECT COALESCE(SUM(total),0) AS n FROM orders WHERE status = 'paid'") * 100) / 100,
    subscriptions: one("SELECT COUNT(*) AS n FROM subscriptions WHERE status = 'active'"),
    aiMessages: one("SELECT COUNT(*) AS n FROM ai_messages WHERE role = 'user'"),
    openTickets: one("SELECT COUNT(*) AS n FROM tickets WHERE status = 'open'"),
    pendingPayments: one("SELECT COUNT(*) AS n FROM orders WHERE status = 'awaiting_payment'"),
    pendingVerifications: one("SELECT COUNT(*) AS n FROM verifications WHERE status = 'pending'"),
    pendingAds: one("SELECT COUNT(*) AS n FROM ad_campaigns WHERE status = 'pending'"),
    pendingAdPayments: one("SELECT COUNT(*) AS n FROM payments WHERE status = 'pending'"),
    reports: one("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'"),
  });
});

api.get('/admin/users', requireAdmin, (_req, res) => {
  res.json(db.prepare(
    `SELECT u.id, u.name, u.email, u.role, u.created_at AS createdAt,
            (SELECT c.name FROM memberships m JOIN companies c ON c.id = m.company_id WHERE m.user_id = u.id LIMIT 1) AS company
       FROM users u ORDER BY u.id`
  ).all());
});

api.patch('/admin/users/:id/role', requireAdmin, (req, res) => {
  const role = str(req.body.role, 20);
  if (!['user', 'admin'].includes(role)) return res.status(400).json({ error: 'Role must be user or admin.' });
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot change your own role.' });
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, target.id);
  audit(req.user.id, 'admin.user.role', 'users', target.id, { role });
  res.json({ ok: true });
});

api.get('/admin/listings', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT l.*, u.name AS seller_name FROM listings l JOIN users u ON u.id = l.seller_id ORDER BY l.id DESC').all();
  res.json(rows.map(listingRow));
});

api.patch('/admin/listings/:id', requireAdmin, (req, res) => {
  const status = str(req.body.status, 20);
  if (!['active', 'rejected', 'pending'].includes(status)) return res.status(400).json({ error: 'Status must be active, rejected or pending.' });
  const row = db.prepare('SELECT * FROM listings WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Listing not found.' });
  db.prepare('UPDATE listings SET status = ? WHERE id = ?').run(status, row.id);
  db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)').run(
    row.seller_id, `Listing ${status}`, `"${row.title}" was ${status === 'active' ? 'approved and is now live' : status}.`
  );
  audit(req.user.id, 'admin.listing.status', 'listings', row.id, { status });
  res.json({ ok: true });
});

api.get('/admin/orders', requireAdmin, (_req, res) => {
  const orders = db.prepare('SELECT o.*, u.name AS buyer FROM orders o JOIN users u ON u.id = o.buyer_id ORDER BY o.id DESC LIMIT 100').all();
  const items = (id) => db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id);
  res.json(orders.map((o) => ({ ...o, items: items(o.id) })));
});

api.patch('/admin/orders/:id', requireAdmin, (req, res) => {
  const status = str(req.body.status, 30);
  if (!['awaiting_payment', 'paid', 'processing', 'shipped', 'completed', 'cancelled'].includes(status)) return res.status(400).json({ error: 'Unknown order status.' });
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Order not found.' });
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, row.id);
  db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)').run(row.buyer_id, `Order ${row.reference} ${status.replace('_', ' ')}`, 'Updated by ICEBACK support.');
  audit(req.user.id, 'admin.order.status', 'orders', row.id, { status });
  res.json({ ok: true });
});

api.get('/admin/tickets', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM tickets ORDER BY id DESC LIMIT 100').all());
});

api.patch('/admin/tickets/:id', requireAdmin, (req, res) => {
  const status = str(req.body.status, 20);
  if (!['open', 'closed'].includes(status)) return res.status(400).json({ error: 'Status must be open or closed.' });
  db.prepare('UPDATE tickets SET status = ? WHERE id = ?').run(status, Number(req.params.id));
  res.json({ ok: true });
});

api.get('/admin/audit', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT a.*, u.name AS actor FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT 100').all());
});

api.get('/admin/plans', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM plans ORDER BY sort').all().map((p) => ({ ...p, limits: JSON.parse(p.limits_json), features: JSON.parse(p.features_json) })));
});

api.patch('/admin/plans/:code', requireAdmin, (req, res) => {
  const plan = db.prepare('SELECT * FROM plans WHERE code = ?').get(str(req.params.code, 30));
  if (!plan) return res.status(404).json({ error: 'Plan not found.' });
  const limits = { ...JSON.parse(plan.limits_json), ...(req.body.limits || {}) };
  db.prepare('UPDATE plans SET price_month = ?, price_year = ?, limits_json = ? WHERE id = ?').run(
    num(req.body.priceMonth, plan.price_month), num(req.body.priceYear, plan.price_year), JSON.stringify(limits), plan.id
  );
  audit(req.user.id, 'admin.plan.update', 'plans', plan.id, { limits });
  res.json({ ok: true });
});

api.use(social.router);
api.use(ads.router);
api.use(adminGrowth.router);

api.use((req, res) => res.status(404).json({ error: `No API route for ${req.method} ${req.path}` }));

app.use('/api', api);

// Serve the production build if it exists (dev uses the Vite server).
const dist = path.join(__dirname, '..', 'dist');
app.use(express.static(dist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(dist, 'index.html'), (err) => { if (err) next(); });
});

app.use((err, _req, res, _next) => {
  console.error('[iceback] unhandled error:', err && err.message);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

const PORT = Number(process.env.API_PORT || 3001);
app.listen(PORT, '0.0.0.0', () => console.log(`[iceback] API listening on http://0.0.0.0:${PORT}`));
