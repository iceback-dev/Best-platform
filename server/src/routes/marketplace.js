import express from 'express';
import { q, one, tx, audit, notify } from '../db.js';
import { asyncH, bad, idParam, notFound, forbidden, unauthorized, paging } from '../lib/http.js';
import { cleanFields } from '../lib/resource.js';
import { requireAuth, requireAdmin, uniqueSlug, slugify } from '../lib/auth.js';

const router = express.Router();

async function setting(key, fallback) {
  const row = await one('SELECT value FROM platform_settings WHERE key = $1', [key]);
  return row ? row.value : fallback;
}

function money(n) {
  return Math.round(Number(n) * 100) / 100;
}

/* ------------------------------------------------------------------ */
/* Public catalogue                                                    */
/* ------------------------------------------------------------------ */

router.get('/categories', asyncH(async (_req, res) => {
  const rows = await q(
    `SELECT c.*, (SELECT count(*)::int FROM listings l WHERE l.category_id = c.id AND l.status = 'active') AS listing_count
       FROM marketplace_categories c ORDER BY c.sort`
  );
  res.json({ items: rows.rows });
}));

router.get('/listings', asyncH(async (req, res) => {
  const { limit, offset, page } = paging(req, 24, 60);
  const params = [];
  const where = ["l.status = 'active'", "s.status = 'approved'"];
  if (req.query.q) {
    params.push(`%${String(req.query.q).slice(0, 80)}%`);
    where.push(`(l.title ILIKE $${params.length} OR l.description ILIKE $${params.length})`);
  }
  if (req.query.category) {
    params.push(String(req.query.category));
    where.push(`c.slug = $${params.length}`);
  }
  if (req.query.kind && ['physical', 'digital', 'service'].includes(req.query.kind)) {
    params.push(req.query.kind);
    where.push(`l.kind = $${params.length}`);
  }
  if (req.query.min) { params.push(Number(req.query.min)); where.push(`l.price >= $${params.length}`); }
  if (req.query.max) { params.push(Number(req.query.max)); where.push(`l.price <= $${params.length}`); }
  const sort = req.query.sort === 'price_asc' ? 'l.price ASC'
    : req.query.sort === 'price_desc' ? 'l.price DESC'
      : req.query.sort === 'rating' ? 'avg_rating DESC NULLS LAST, l.created_at DESC'
        : 'l.featured DESC, l.created_at DESC';
  params.push(limit, offset);
  const rows = await q(
    `SELECT l.*, s.name AS store_name, s.slug AS store_slug, s.status AS store_status,
            c.name AS category_name, c.slug AS category_slug,
            COALESCE((SELECT round(avg(rating)::numeric, 1) FROM listing_reviews r WHERE r.listing_id = l.id), 0) AS avg_rating,
            (SELECT count(*)::int FROM listing_reviews r WHERE r.listing_id = l.id) AS review_count
       FROM listings l
       JOIN seller_stores s ON s.id = l.store_id
       LEFT JOIN marketplace_categories c ON c.id = l.category_id
      WHERE ${where.join(' AND ')}
      ORDER BY ${sort} LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  const count = await one(
    `SELECT count(*)::int AS n FROM listings l JOIN seller_stores s ON s.id = l.store_id
       LEFT JOIN marketplace_categories c ON c.id = l.category_id WHERE ${where.join(' AND ')}`,
    params.slice(0, params.length - 2)
  );
  res.json({ items: rows.rows, total: count.n, page, limit });
}));

router.get('/listings/:id', asyncH(async (req, res) => {
  const listing = await one(
    `SELECT l.*, s.name AS store_name, s.slug AS store_slug, s.description AS store_description,
            s.logo_url AS store_logo, s.status AS store_status, s.user_id AS seller_user_id,
            u.username AS seller_username, c.name AS category_name, c.slug AS category_slug,
            COALESCE((SELECT round(avg(rating)::numeric, 1) FROM listing_reviews r WHERE r.listing_id = l.id), 0) AS avg_rating,
            (SELECT count(*)::int FROM listing_reviews r WHERE r.listing_id = l.id) AS review_count
       FROM listings l
       JOIN seller_stores s ON s.id = l.store_id
       JOIN users u ON u.id = s.user_id
       LEFT JOIN marketplace_categories c ON c.id = l.category_id
      WHERE l.id = $1`,
    [idParam(req)]
  );
  if (!listing) throw notFound('That listing does not exist.');
  if (listing.status !== 'active' && listing.store_status !== 'approved') {
    const viewer = await one(
      'SELECT 1 FROM users WHERE id = (SELECT user_id FROM seller_stores WHERE id = $1)',
      [listing.store_id]
    );
    if (!viewer) throw notFound();
  }
  const reviews = await q(
    `SELECT r.*, u.username, u.full_name FROM listing_reviews r JOIN users u ON u.id = r.user_id
      WHERE r.listing_id = $1 ORDER BY r.created_at DESC LIMIT 20`,
    [listing.id]
  );
  res.json({ item: listing, reviews: reviews.rows });
}));

router.get('/featured', asyncH(async (_req, res) => {
  const rows = await q(
    `SELECT l.id, l.title, l.price, l.currency, l.images, l.kind, s.name AS store_name, c.name AS category_name
       FROM listings l JOIN seller_stores s ON s.id = l.store_id
       LEFT JOIN marketplace_categories c ON c.id = l.category_id
      WHERE l.status = 'active' AND s.status = 'approved'
      ORDER BY l.featured DESC, l.created_at DESC LIMIT 8`
  );
  res.json({ items: rows.rows });
}));

/* ------------------------------------------------------------------ */
/* Seller                                                              */
/* ------------------------------------------------------------------ */

router.get('/store/me', requireAuth, asyncH(async (req, res) => {
  const store = await one('SELECT * FROM seller_stores WHERE user_id = $1', [req.user.id]);
  if (!store) return res.json({ store: null });
  const stats = await one(
    `SELECT
      (SELECT count(*)::int FROM listings WHERE store_id = $1) AS listings,
      (SELECT count(*)::int FROM listings WHERE store_id = $1 AND status = 'active') AS active_listings,
      (SELECT COALESCE(sum(oi.qty * oi.unit_price),0) FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE oi.seller_id = $2 AND o.status IN ('paid','processing','shipped','delivered')) AS gross_sales,
      (SELECT count(DISTINCT o.id)::int FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE oi.seller_id = $2) AS orders`,
    [store.id, req.user.id]
  );
  res.json({ store, stats });
}));

router.post('/store', requireAuth, asyncH(async (req, res) => {
  const existing = await one('SELECT 1 FROM seller_stores WHERE user_id = $1', [req.user.id]);
  if (existing) throw bad('You already have a store application.');
  const name = String(req.body.name || '').trim();
  if (name.length < 2) throw bad('Enter your store name.');
  const slug = await uniqueSlug('seller_stores', name);
  const row = await one(
    `INSERT INTO seller_stores (user_id, name, slug, description, logo_url) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [req.user.id, name.slice(0, 120), slug, String(req.body.description || '').slice(0, 1000),
      req.body.logo_url ? String(req.body.logo_url).slice(0, 500) : null]
  );
  await audit(req.user.id, 'seller_apply', 'seller_stores', row.id, { name });
  res.status(201).json({ item: row });
}));

router.patch('/store/me', requireAuth, asyncH(async (req, res) => {
  const values = cleanFields([
    { name: 'name', max: 120 },
    { name: 'description', max: 1000 },
    { name: 'logo_url', max: 500 },
  ], req.body, { partial: true });
  const keys = Object.keys(values);
  if (!keys.length) throw bad('Nothing to update.');
  const row = await one(
    `UPDATE seller_stores SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE user_id = $${keys.length + 1} RETURNING *`,
    [...Object.values(values), req.user.id]
  );
  if (!row) throw notFound('Create a store first.');
  res.json({ item: row });
}));

router.get('/store/listings', requireAuth, asyncH(async (req, res) => {
  const store = await one('SELECT * FROM seller_stores WHERE user_id = $1', [req.user.id]);
  if (!store) return res.json({ items: [], store: null });
  const rows = await q('SELECT * FROM listings WHERE store_id = $1 ORDER BY created_at DESC', [store.id]);
  res.json({ items: rows.rows, store });
}));

const LISTING_FIELDS = [
  { name: 'title', required: true, max: 160 },
  { name: 'description', max: 5000 },
  { name: 'price', type: 'number', min: 0, required: true },
  { name: 'currency', max: 3 },
  { name: 'stock', type: 'int', min: 0 },
  { name: 'kind', type: 'enum', enum: ['physical', 'digital', 'service'] },
  { name: 'category_id', type: 'int' },
  { name: 'images', type: 'json' },
  { name: 'status', type: 'enum', enum: ['draft', 'active', 'sold_out'] },
];

router.post('/listings', requireAuth, asyncH(async (req, res) => {
  const store = await one('SELECT * FROM seller_stores WHERE user_id = $1', [req.user.id]);
  if (!store) throw bad('Create your store before adding listings.');
  if (store.status !== 'approved') throw forbidden('Your store is still under review. You can add listings once it is approved.');
  const values = cleanFields(LISTING_FIELDS, req.body);
  const row = await one(
    `INSERT INTO listings (store_id, seller_id, category_id, title, description, price, currency, stock, kind, images, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [store.id, req.user.id, values.category_id, values.title, values.description, values.price,
      values.currency || 'USD', values.stock ?? 0, values.kind || 'physical',
      JSON.stringify(values.images || []), values.status || 'active']
  );
  await audit(req.user.id, 'create', 'listings', row.id, { store_id: store.id });
  res.status(201).json({ item: row });
}));

router.patch('/listings/:id', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const listing = await one('SELECT * FROM listings WHERE id = $1', [id]);
  if (!listing) throw notFound();
  if (listing.seller_id !== req.user.id && req.user.role !== 'admin') throw forbidden();
  const values = cleanFields(LISTING_FIELDS, req.body, { partial: true });
  if (values.images) values.images = JSON.stringify(values.images);
  const keys = Object.keys(values);
  if (!keys.length) throw bad('Nothing to update.');
  const row = await one(
    `UPDATE listings SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1} RETURNING *`,
    [...Object.values(values), id]
  );
  await audit(req.user.id, 'update', 'listings', id, { fields: keys });
  res.json({ item: row });
}));

router.delete('/listings/:id', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const row = await one(
    `UPDATE listings SET status = 'removed' WHERE id = $1 AND seller_id = $2 RETURNING id`,
    [id, req.user.id]
  );
  if (!row) throw notFound();
  res.json({ ok: true });
}));

router.get('/seller/orders', requireAuth, asyncH(async (req, res) => {
  const rows = await q(
    `SELECT o.id, o.reference, o.status, o.created_at, o.delivery_address, u.username AS buyer_username, u.full_name AS buyer_name,
            sum(oi.qty * oi.unit_price)::float AS seller_total,
            json_agg(json_build_object('title', oi.title, 'qty', oi.qty, 'unit_price', oi.unit_price)) AS items
       FROM orders o
       JOIN order_items oi ON oi.order_id = o.id AND oi.seller_id = $1
       JOIN users u ON u.id = o.buyer_id
      GROUP BY o.id, u.username, u.full_name
      ORDER BY o.created_at DESC LIMIT 100`,
    [req.user.id]
  );
  res.json({ items: rows.rows });
}));

router.patch('/orders/:id/status', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const next = ['processing', 'shipped', 'delivered', 'cancelled'].includes(req.body.status) ? req.body.status : null;
  if (!next) throw bad('Choose a valid order status.');
  const order = await one('SELECT * FROM orders WHERE id = $1', [id]);
  if (!order) throw notFound();
  const sells = await one('SELECT 1 FROM order_items WHERE order_id = $1 AND seller_id = $2', [id, req.user.id]);
  if (!sells && req.user.role !== 'admin') throw forbidden();
  if (!['paid', 'processing', 'shipped'].includes(order.status)) throw bad('This order can no longer be updated.');
  const row = await one('UPDATE orders SET status = $1 WHERE id = $2 RETURNING *', [next, id]);
  await notify(order.buyer_id, 'order', `Order ${order.reference} ${next}`,
    `Your order status changed to ${next.replace('_', ' ')}.`, '/app/marketplace/orders');
  await audit(req.user.id, 'order_status', 'orders', id, { status: next });
  res.json({ item: row });
}));

router.get('/seller/payouts', requireAuth, asyncH(async (req, res) => {
  const store = await one('SELECT id FROM seller_stores WHERE user_id = $1', [req.user.id]);
  if (!store) return res.json({ items: [] });
  const rows = await q('SELECT * FROM seller_payouts WHERE store_id = $1 ORDER BY created_at DESC', [store.id]);
  res.json({ items: rows.rows });
}));

router.get('/store/:slug', asyncH(async (req, res) => {
  const store = await one(
    `SELECT s.*, u.username, u.full_name FROM seller_stores s JOIN users u ON u.id = s.user_id
      WHERE s.slug = $1 AND s.status = 'approved'`,
    [String(req.params.slug)]
  );
  if (!store) throw notFound('That store does not exist.');
  const listings = await q(
    `SELECT l.*, COALESCE((SELECT round(avg(rating)::numeric,1) FROM listing_reviews r WHERE r.listing_id = l.id),0) AS avg_rating,
            (SELECT count(*)::int FROM listing_reviews r WHERE r.listing_id = l.id) AS review_count
       FROM listings l WHERE l.store_id = $1 AND l.status = 'active' ORDER BY l.created_at DESC`,
    [store.id]
  );
  res.json({ store, listings: listings.rows });
}));

/* ------------------------------------------------------------------ */
/* Buyer: orders                                                       */
/* ------------------------------------------------------------------ */

router.post('/orders', requireAuth, asyncH(async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!items.length) throw bad('Your cart is empty.');
  if (items.length > 50) throw bad('Too many items in one order.');
  const address = String(req.body.delivery_address || '').trim();
  const commissionPercent = Number(await setting('commission_percent', 10));

  const order = await tx(async (client) => {
    let subtotal = 0;
    const lines = [];
    for (const raw of items) {
      const listingId = Number(raw.listing_id);
      const qty = Math.max(1, Math.min(Number(raw.qty) || 1, 999));
      if (!Number.isInteger(listingId)) throw bad('Invalid cart item.');
      const { rows } = await client.query(
        `SELECT l.*, s.status AS store_status, s.commission_percent
           FROM listings l JOIN seller_stores s ON s.id = l.store_id
          WHERE l.id = $1 FOR UPDATE OF l`,
        [listingId]
      );
      const listing = rows[0];
      if (!listing || listing.status !== 'active' || listing.store_status !== 'approved') {
        throw bad('One of the items is no longer available.');
      }
      if (listing.seller_id === req.user.id) throw bad('You cannot buy your own listing.');
      if (listing.kind === 'physical' && listing.stock < qty) {
        throw bad(`Only ${listing.stock} left of "${listing.title}".`);
      }
      subtotal += Number(listing.price) * qty;
      lines.push({ listing, qty });
    }
    subtotal = money(subtotal);
    const commission = money(subtotal * commissionPercent / 100);
    const countRes = await client.query('SELECT count(*)::int AS n FROM orders');
    const reference = `IB-${String(countRes.rows[0].n + 1).padStart(6, '0')}`;
    const { rows: orderRows } = await client.query(
      `INSERT INTO orders (buyer_id, reference, subtotal, commission, total, delivery_address, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [req.user.id, reference, subtotal, commission, subtotal, address || null,
        req.body.notes ? String(req.body.notes).slice(0, 1000) : null]
    );
    const created = orderRows[0];
    for (const { listing, qty } of lines) {
      await client.query(
        `INSERT INTO order_items (order_id, listing_id, seller_id, title, qty, unit_price)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [created.id, listing.id, listing.seller_id, listing.title, qty, listing.price]
      );
      if (listing.kind === 'physical') {
        await client.query('UPDATE listings SET stock = stock - $1 WHERE id = $2', [qty, listing.id]);
      }
    }
    const { rows: payRows } = await client.query(
      `INSERT INTO payments (user_id, kind, reference, amount, currency, provider, meta)
       VALUES ($1,'marketplace',$2,$3,'USD','manual',$4) RETURNING *`,
      [req.user.id, `${reference}-PAY`, subtotal, JSON.stringify({ order_id: created.id })]
    );
    return { order: created, payment: payRows[0], sellers: [...new Set(lines.map((l) => l.listing.seller_id))] };
  });

  for (const sellerId of order.sellers) {
    await notify(sellerId, 'order', 'New order received',
      `Order ${order.order.reference} includes one of your listings. Payment is awaiting verification.`, '/app/seller/orders');
  }
  await audit(req.user.id, 'create', 'orders', order.order.id, { total: order.order.total });
  res.status(201).json({ item: order.order, payment: order.payment });
}));

router.get('/orders', requireAuth, asyncH(async (req, res) => {
  const rows = await q(
    `SELECT o.*, json_agg(json_build_object('title', oi.title, 'qty', oi.qty, 'unit_price', oi.unit_price, 'listing_id', oi.listing_id)) AS items
       FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.buyer_id = $1 GROUP BY o.id ORDER BY o.created_at DESC LIMIT 100`,
    [req.user.id]
  );
  res.json({ items: rows.rows });
}));

router.get('/orders/:id', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const order = await one('SELECT * FROM orders WHERE id = $1', [id]);
  if (!order) throw notFound();
  const items = await q('SELECT * FROM order_items WHERE order_id = $1', [id]);
  const isSeller = items.rows.some((i) => i.seller_id === req.user.id);
  if (order.buyer_id !== req.user.id && !isSeller && req.user.role !== 'admin') throw forbidden();
  const payment = await one("SELECT * FROM payments WHERE kind = 'marketplace' AND (meta->>'order_id')::bigint = $1", [id]);
  const dispute = await one('SELECT * FROM disputes WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1', [id]);
  res.json({ item: order, items: items.rows, payment, dispute });
}));

router.post('/orders/:id/cancel', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const order = await one('SELECT * FROM orders WHERE id = $1 AND buyer_id = $2', [id, req.user.id]);
  if (!order) throw notFound();
  if (order.status !== 'pending_payment') throw bad('Only unpaid orders can be cancelled.');
  await tx(async (client) => {
    await client.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [id]);
    const items = await client.query('SELECT listing_id, qty FROM order_items WHERE order_id = $1', [id]);
    for (const item of items.rows) {
      await client.query(
        "UPDATE listings SET stock = stock + $1 WHERE id = $2 AND kind = 'physical'",
        [item.qty, item.listing_id]
      );
    }
    await client.query("UPDATE payments SET status = 'cancelled' WHERE kind = 'marketplace' AND (meta->>'order_id')::bigint = $1 AND status = 'pending'", [id]);
  });
  await audit(req.user.id, 'order_cancel', 'orders', id);
  res.json({ ok: true });
}));

router.post('/orders/:id/dispute', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const order = await one('SELECT * FROM orders WHERE id = $1', [id]);
  if (!order) throw notFound();
  const reason = String(req.body.reason || '').trim();
  if (!reason) throw bad('Describe the problem.');
  const items = await one('SELECT 1 FROM order_items WHERE order_id = $1 AND seller_id = $2', [id, req.user.id]);
  if (order.buyer_id !== req.user.id && !items) throw forbidden();
  const open = await one("SELECT 1 FROM disputes WHERE order_id = $1 AND status IN ('open','investigating')", [id]);
  if (open) throw bad('There is already an open dispute for this order.');
  const row = await one(
    'INSERT INTO disputes (order_id, opened_by, reason) VALUES ($1,$2,$3) RETURNING *',
    [id, req.user.id, reason.slice(0, 2000)]
  );
  await q("UPDATE orders SET status = 'disputed' WHERE id = $1", [id]);
  await audit(req.user.id, 'dispute_open', 'orders', id, { reason });
  res.status(201).json({ item: row });
}));

router.post('/listings/:id/reviews', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw bad('Choose a rating from 1 to 5.');
  const purchased = await one(
    `SELECT 1 FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE oi.listing_id = $1 AND o.buyer_id = $2 AND o.status = 'delivered' LIMIT 1`,
    [id, req.user.id]
  );
  if (!purchased) throw forbidden('Only buyers with a delivered order can review this listing.');
  const row = await one(
    `INSERT INTO listing_reviews (listing_id, user_id, rating, body) VALUES ($1,$2,$3,$4)
     ON CONFLICT (listing_id, user_id) DO UPDATE SET rating = EXCLUDED.rating, body = EXCLUDED.body
     RETURNING *`,
    [id, req.user.id, rating, String(req.body.body || '').slice(0, 1000)]
  );
  res.status(201).json({ item: row });
}));

/* ------------------------------------------------------------------ */
/* Admin moderation                                                    */
/* ------------------------------------------------------------------ */

router.get('/admin/stores', requireAuth, requireAdmin, asyncH(async (req, res) => {
  const status = req.query.status;
  const params = [];
  let where = '1=1';
  if (status) { params.push(status); where = 's.status = $1'; }
  const rows = await q(
    `SELECT s.*, u.username, u.full_name, u.email,
            (SELECT count(*)::int FROM listings l WHERE l.store_id = s.id) AS listing_count
       FROM seller_stores s JOIN users u ON u.id = s.user_id
      WHERE ${where} ORDER BY s.created_at DESC`,
    params
  );
  res.json({ items: rows.rows });
}));

router.patch('/admin/stores/:id', requireAuth, requireAdmin, asyncH(async (req, res) => {
  const id = idParam(req);
  const status = ['pending', 'approved', 'rejected', 'suspended'].includes(req.body.status) ? req.body.status : null;
  if (!status) throw bad('Choose a valid store status.');
  const row = await one(
    `UPDATE seller_stores SET status = $1, review_note = $2, approved_at = CASE WHEN $1 = 'approved' THEN now() ELSE approved_at END
      WHERE id = $3 RETURNING *`,
    [status, req.body.review_note ? String(req.body.review_note).slice(0, 1000) : null, id]
  );
  if (!row) throw notFound();
  await notify(row.user_id, 'marketplace', `Store ${status}`,
    status === 'approved' ? 'Your store is approved. You can publish listings now.' : `Your store status is now ${status}.`,
    '/app/seller');
  await audit(req.user.id, 'seller_review', 'seller_stores', id, { status });
  res.json({ item: row });
}));

router.get('/admin/listings', requireAuth, requireAdmin, asyncH(async (req, res) => {
  const rows = await q(
    `SELECT l.*, s.name AS store_name, u.username AS seller_username
       FROM listings l JOIN seller_stores s ON s.id = l.store_id JOIN users u ON u.id = l.seller_id
      ORDER BY l.created_at DESC LIMIT 200`
  );
  res.json({ items: rows.rows });
}));

router.patch('/admin/listings/:id', requireAuth, requireAdmin, asyncH(async (req, res) => {
  const id = idParam(req);
  const status = ['draft', 'active', 'removed', 'sold_out'].includes(req.body.status) ? req.body.status : null;
  const featured = req.body.featured === undefined ? null : !!req.body.featured;
  if (!status && featured === null) throw bad('Nothing to update.');
  const row = await one(
    `UPDATE listings SET status = COALESCE($1, status), featured = COALESCE($2, featured) WHERE id = $3 RETURNING *`,
    [status, featured, id]
  );
  if (!row) throw notFound();
  await audit(req.user.id, 'listing_moderate', 'listings', id, { status, featured });
  res.json({ item: row });
}));

router.get('/admin/orders', requireAuth, requireAdmin, asyncH(async (req, res) => {
  const rows = await q(
    `SELECT o.*, u.username AS buyer_username, p.status AS payment_status, p.reference AS payment_reference
       FROM orders o JOIN users u ON u.id = o.buyer_id
       LEFT JOIN payments p ON p.kind = 'marketplace' AND (p.meta->>'order_id')::bigint = o.id
      ORDER BY o.created_at DESC LIMIT 200`
  );
  res.json({ items: rows.rows });
}));

router.get('/admin/disputes', requireAuth, requireAdmin, asyncH(async (_req, res) => {
  const rows = await q(
    `SELECT d.*, o.reference, o.total, u.username AS opened_by_username
       FROM disputes d JOIN orders o ON o.id = d.order_id JOIN users u ON u.id = d.opened_by
      ORDER BY d.created_at DESC`
  );
  res.json({ items: rows.rows });
}));

router.patch('/admin/disputes/:id', requireAuth, requireAdmin, asyncH(async (req, res) => {
  const id = idParam(req);
  const status = ['open', 'investigating', 'resolved', 'rejected'].includes(req.body.status) ? req.body.status : null;
  if (!status) throw bad('Choose a valid dispute status.');
  const row = await one(
    `UPDATE disputes SET status = $1, resolution = $2, resolved_at = CASE WHEN $1 IN ('resolved','rejected') THEN now() ELSE NULL END
      WHERE id = $3 RETURNING *`,
    [status, req.body.resolution ? String(req.body.resolution).slice(0, 2000) : null, id]
  );
  if (!row) throw notFound();
  await notify(row.opened_by, 'dispute', 'Dispute update', `Your dispute is now ${status}.`, '/app/marketplace/orders');
  await audit(req.user.id, 'dispute_review', 'disputes', id, { status });
  res.json({ item: row });
}));

export default router;
