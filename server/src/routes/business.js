import express from 'express';
import { q, one, tx, audit } from '../db.js';
import { asyncH, bad, idParam, notFound, forbidden, paging } from '../lib/http.js';
import { companyResource, cleanFields, validateItems } from '../lib/resource.js';
import { assertCapacity, planFor, usageFor } from '../lib/entitlements.js';

const router = express.Router();

/* ------------------------------------------------------------------ */
/* Company profile                                                     */
/* ------------------------------------------------------------------ */

router.get('/company', asyncH(async (req, res) => {
  res.json({ item: req.company, plan: await planFor(req.company.id), usage: await usageFor(req.company.id) });
}));

router.patch('/company', asyncH(async (req, res) => {
  if (!['owner', 'admin'].includes(req.company.member_role)) throw forbidden('Only workspace owners and admins can change company details.');
  const values = cleanFields([
    { name: 'name', required: true, max: 120 },
    { name: 'industry', max: 40 },
    { name: 'country', max: 3 },
    { name: 'currency', max: 3 },
    { name: 'description', max: 2000 },
    { name: 'logo_url', max: 500 },
    { name: 'phone', max: 40 },
    { name: 'address', max: 300 },
  ], req.body, { partial: true });
  const keys = Object.keys(values);
  if (!keys.length) throw bad('Nothing to update.');
  const row = await one(
    `UPDATE companies SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1} RETURNING *`,
    [...Object.values(values), req.company.id]
  );
  await audit(req.user.id, 'update', 'company', req.company.id, { fields: keys });
  res.json({ item: row });
}));

/* ------------------------------------------------------------------ */
/* Team members                                                        */
/* ------------------------------------------------------------------ */

router.get('/members', asyncH(async (req, res) => {
  const rows = await q(
    `SELECT m.id, m.role, m.created_at, u.id AS user_id, u.full_name, u.email, u.username, p.avatar_url
       FROM company_members m JOIN users u ON u.id = m.user_id
       LEFT JOIN profiles p ON p.user_id = u.id
      WHERE m.company_id = $1 ORDER BY m.created_at`,
    [req.company.id]
  );
  res.json({ items: rows.rows, plan: await planFor(req.company.id) });
}));

router.post('/members', asyncH(async (req, res) => {
  if (!['owner', 'admin'].includes(req.company.member_role)) throw forbidden();
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) throw bad('Enter the email address of the person you are inviting.');
  const role = ['admin', 'staff', 'viewer'].includes(req.body.role) ? req.body.role : 'staff';
  const user = await one('SELECT id, full_name FROM users WHERE email = $1', [email]);
  if (!user) throw bad('That person does not have an ICEBACK account yet. Ask them to register first.');
  const existing = await one('SELECT 1 FROM company_members WHERE company_id = $1 AND user_id = $2', [req.company.id, user.id]);
  if (existing) throw bad('That person is already in this workspace.');
  const { n } = await one('SELECT count(*)::int AS n FROM company_members WHERE company_id = $1', [req.company.id]);
  await assertCapacity(req.company.id, 'members', n);
  const row = await one(
    `INSERT INTO company_members (company_id, user_id, role) VALUES ($1,$2,$3) RETURNING *`,
    [req.company.id, user.id, role]
  );
  await audit(req.user.id, 'member_add', 'company', req.company.id, { user_id: user.id, role });
  res.status(201).json({ item: row });
}));

router.patch('/members/:id', asyncH(async (req, res) => {
  if (req.company.member_role !== 'owner') throw forbidden('Only the workspace owner can change member roles.');
  const id = idParam(req);
  const role = ['admin', 'staff', 'viewer'].includes(req.body.role) ? req.body.role : null;
  if (!role) throw bad('Choose a valid role.');
  const row = await one(
    `UPDATE company_members SET role = $1 WHERE id = $2 AND company_id = $3 AND role <> 'owner' RETURNING *`,
    [role, id, req.company.id]
  );
  if (!row) throw notFound('Member not found or is the workspace owner.');
  res.json({ item: row });
}));

router.delete('/members/:id', asyncH(async (req, res) => {
  if (!['owner', 'admin'].includes(req.company.member_role)) throw forbidden();
  const id = idParam(req);
  const row = await one(
    `DELETE FROM company_members WHERE id = $1 AND company_id = $2 AND role <> 'owner' RETURNING id`,
    [id, req.company.id]
  );
  if (!row) throw notFound('Member not found or is the workspace owner.');
  res.json({ ok: true });
}));

/* ------------------------------------------------------------------ */
/* Standard company resources                                          */
/* ------------------------------------------------------------------ */

companyResource(router, {
  path: 'customers', table: 'customers', quotaKey: 'customers',
  searchColumns: ['name', 'email', 'phone'], orderBy: 'name ASC',
  fields: [
    { name: 'name', required: true, max: 160 },
    { name: 'email', max: 160 },
    { name: 'phone', max: 40 },
    { name: 'address', max: 300 },
    { name: 'notes', max: 2000 },
  ],
});

companyResource(router, {
  path: 'products', table: 'products', quotaKey: 'products',
  searchColumns: ['name', 'sku', 'category'], orderBy: 'name ASC',
  fields: [
    { name: 'name', required: true, max: 160 },
    { name: 'sku', max: 60 },
    { name: 'category', max: 80 },
    { name: 'kind', type: 'enum', enum: ['product', 'service'], default: 'product' },
    { name: 'price', type: 'number', min: 0, default: 0 },
    { name: 'cost', type: 'number', min: 0, default: 0 },
    { name: 'stock_qty', type: 'number', min: 0, default: 0 },
    { name: 'reorder_level', type: 'number', min: 0, default: 0 },
    { name: 'description', max: 2000 },
  ],
});

companyResource(router, {
  path: 'suppliers', table: 'suppliers',
  searchColumns: ['name', 'email', 'phone'], orderBy: 'name ASC',
  fields: [
    { name: 'name', required: true, max: 160 },
    { name: 'email', max: 160 },
    { name: 'phone', max: 40 },
    { name: 'address', max: 300 },
    { name: 'notes', max: 2000 },
  ],
});

companyResource(router, {
  path: 'expenses', table: 'expenses',
  searchColumns: ['category', 'description'], orderBy: 'expense_date DESC, id DESC',
  fields: [
    { name: 'category', max: 80 },
    { name: 'description', max: 300 },
    { name: 'amount', type: 'number', min: 0, required: true },
    { name: 'expense_date', type: 'date' },
  ],
});

companyResource(router, {
  path: 'employees', table: 'employees',
  searchColumns: ['full_name', 'role_title', 'email'], orderBy: 'full_name ASC',
  fields: [
    { name: 'full_name', required: true, max: 160 },
    { name: 'role_title', max: 120 },
    { name: 'email', max: 160 },
    { name: 'phone', max: 40 },
    { name: 'salary', type: 'number', min: 0, default: 0 },
    { name: 'hired_on', type: 'date' },
    { name: 'status', type: 'enum', enum: ['active', 'on_leave', 'ended'], default: 'active' },
  ],
});

companyResource(router, {
  path: 'projects', table: 'projects', quotaKey: 'projects',
  searchColumns: ['name', 'description'], orderBy: 'created_at DESC',
  fields: [
    { name: 'name', required: true, max: 160 },
    { name: 'status', type: 'enum', enum: ['planned', 'active', 'on_hold', 'completed', 'cancelled'], default: 'active' },
    { name: 'start_date', type: 'date' },
    { name: 'due_date', type: 'date' },
    { name: 'budget', type: 'number', min: 0, default: 0 },
    { name: 'description', max: 2000 },
  ],
});

companyResource(router, {
  path: 'tasks', table: 'tasks',
  searchColumns: ['title'], orderBy: 'created_at DESC',
  fields: [
    { name: 'project_id', type: 'int' },
    { name: 'title', required: true, max: 200 },
    { name: 'status', type: 'enum', enum: ['todo', 'in_progress', 'done'], default: 'todo' },
    { name: 'priority', type: 'enum', enum: ['low', 'normal', 'high'], default: 'normal' },
    { name: 'due_date', type: 'date' },
    { name: 'assignee_id', type: 'int' },
  ],
});

companyResource(router, {
  path: 'appointments', table: 'appointments',
  searchColumns: ['title', 'notes'], orderBy: 'starts_at DESC',
  fields: [
    { name: 'customer_id', type: 'int' },
    { name: 'title', required: true, max: 200 },
    { name: 'starts_at', type: 'datetime', required: true },
    { name: 'ends_at', type: 'datetime' },
    { name: 'status', type: 'enum', enum: ['scheduled', 'completed', 'cancelled', 'no_show'], default: 'scheduled' },
    { name: 'notes', max: 2000 },
  ],
});

companyResource(router, {
  path: 'deliveries', table: 'deliveries',
  searchColumns: ['reference', 'address', 'driver_name'], orderBy: 'created_at DESC',
  fields: [
    { name: 'reference', max: 60 },
    { name: 'customer_id', type: 'int' },
    { name: 'address', max: 300 },
    { name: 'status', type: 'enum', enum: ['pending', 'assigned', 'in_transit', 'delivered', 'failed', 'cancelled'], default: 'pending' },
    { name: 'driver_name', max: 120 },
    { name: 'scheduled_at', type: 'datetime' },
    { name: 'delivered_at', type: 'datetime' },
    { name: 'notes', max: 2000 },
  ],
});

companyResource(router, {
  path: 'documents', table: 'documents',
  searchColumns: ['title', 'kind'], orderBy: 'created_at DESC',
  fields: [
    { name: 'title', required: true, max: 200 },
    { name: 'kind', max: 60 },
    { name: 'url', max: 500 },
  ],
});

companyResource(router, {
  path: 'payroll', table: 'payroll_records',
  searchColumns: ['period'], orderBy: 'period DESC',
  fields: [
    { name: 'employee_id', type: 'int', required: true },
    { name: 'period', required: true, max: 40 },
    { name: 'gross', type: 'number', min: 0, default: 0 },
    { name: 'deductions', type: 'number', min: 0, default: 0 },
    { name: 'net', type: 'number', min: 0, default: 0 },
    { name: 'status', type: 'enum', enum: ['pending', 'paid'], default: 'pending' },
    { name: 'paid_on', type: 'date' },
  ],
});

/* ------------------------------------------------------------------ */
/* Sales                                                               */
/* ------------------------------------------------------------------ */

router.get('/sales', asyncH(async (req, res) => {
  const { limit, offset, page } = paging(req);
  const rows = await q(
    `SELECT s.*, c.name AS customer_name,
            (SELECT count(*)::int FROM sale_items si WHERE si.sale_id = s.id) AS item_count
       FROM sales s LEFT JOIN customers c ON c.id = s.customer_id
      WHERE s.company_id = $1
      ORDER BY s.sale_date DESC, s.id DESC LIMIT $2 OFFSET $3`,
    [req.company.id, limit, offset]
  );
  const { n } = await one('SELECT count(*)::int AS n FROM sales WHERE company_id = $1', [req.company.id]);
  res.json({ items: rows.rows, total: n, page, limit });
}));

router.get('/sales/:id', asyncH(async (req, res) => {
  const sale = await one('SELECT * FROM sales WHERE id = $1 AND company_id = $2', [idParam(req), req.company.id]);
  if (!sale) throw notFound();
  const items = await q('SELECT * FROM sale_items WHERE sale_id = $1 ORDER BY id', [sale.id]);
  res.json({ item: sale, items: items.rows });
}));

router.post('/sales', asyncH(async (req, res) => {
  const header = cleanFields([
    { name: 'customer_id', type: 'int' },
    { name: 'reference', max: 60 },
    { name: 'status', type: 'enum', enum: ['pending', 'paid', 'refunded', 'cancelled'], default: 'paid' },
    { name: 'sale_date', type: 'date' },
    { name: 'notes', max: 2000 },
  ], req.body);
  const items = validateItems(req.body.items);
  const total = Math.round(items.reduce((sum, i) => sum + i.qty * i.unit_price, 0) * 100) / 100;

  const sale = await tx(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO sales (company_id, customer_id, reference, total, status, sale_date, notes)
       VALUES ($1,$2,$3,$4,$5,COALESCE($6::date, CURRENT_DATE),$7) RETURNING *`,
      [req.company.id, header.customer_id, header.reference, total, header.status || 'paid', header.sale_date, header.notes]
    );
    const row = rows[0];
    for (const item of items) {
      await client.query(
        'INSERT INTO sale_items (sale_id, product_id, description, qty, unit_price) VALUES ($1,$2,$3,$4,$5)',
        [row.id, item.product_id, item.description, item.qty, item.unit_price]
      );
      if (item.product_id && header.status === 'paid') {
        await client.query(
          'UPDATE products SET stock_qty = GREATEST(stock_qty - $1, 0) WHERE id = $2 AND company_id = $3',
          [item.qty, item.product_id, req.company.id]
        );
      }
    }
    return row;
  });
  await audit(req.user.id, 'create', 'sales', sale.id, { total });
  res.status(201).json({ item: sale });
}));

router.delete('/sales/:id', asyncH(async (req, res) => {
  const row = await one('DELETE FROM sales WHERE id = $1 AND company_id = $2 RETURNING id', [idParam(req), req.company.id]);
  if (!row) throw notFound();
  res.json({ ok: true });
}));

/* ------------------------------------------------------------------ */
/* Invoices & quotations                                               */
/* ------------------------------------------------------------------ */

async function nextNumber(companyId, table, prefix) {
  const { n } = await one(`SELECT count(*)::int AS n FROM ${table} WHERE company_id = $1`, [companyId]);
  return `${prefix}-${String(n + 1).padStart(4, '0')}`;
}

function documentRoutes(path, table, itemsTable, fk, prefix, statuses, quotaKey, hasValidUntil = false) {
  router.get(`/${path}`, asyncH(async (req, res) => {
    const { limit, offset, page } = paging(req);
    const rows = await q(
      `SELECT d.*, c.name AS customer_name FROM ${table} d
         LEFT JOIN customers c ON c.id = d.customer_id
        WHERE d.company_id = $1 ORDER BY d.issue_date DESC, d.id DESC LIMIT $2 OFFSET $3`,
      [req.company.id, limit, offset]
    );
    const { n } = await one(`SELECT count(*)::int AS n FROM ${table} WHERE company_id = $1`, [req.company.id]);
    res.json({ items: rows.rows, total: n, page, limit });
  }));

  router.get(`/${path}/:id`, asyncH(async (req, res) => {
    const doc = await one(`SELECT * FROM ${table} WHERE id = $1 AND company_id = $2`, [idParam(req), req.company.id]);
    if (!doc) throw notFound();
    const items = await q(`SELECT * FROM ${itemsTable} WHERE ${fk} = $1 ORDER BY id`, [doc.id]);
    res.json({ item: doc, items: items.rows });
  }));

  router.post(`/${path}`, asyncH(async (req, res) => {
    const header = cleanFields([
      { name: 'customer_id', type: 'int' },
      { name: 'issue_date', type: 'date' },
      { name: 'due_date', type: 'date' },
      { name: 'valid_until', type: 'date' },
      { name: 'status', type: 'enum', enum: statuses, default: 'draft' },
      { name: 'tax', type: 'number', min: 0, default: 0 },
      { name: 'notes', max: 2000 },
    ], req.body);
    const items = validateItems(req.body.items);
    const subtotal = Math.round(items.reduce((s, i) => s + i.qty * i.unit_price, 0) * 100) / 100;
    const tax = header.tax || 0;
    const total = Math.round((subtotal + tax) * 100) / 100;

    if (quotaKey) {
      const { n } = await one(
        `SELECT count(*)::int AS n FROM ${table} WHERE company_id = $1 AND created_at >= date_trunc('month', now())`,
        [req.company.id]
      );
      await assertCapacity(req.company.id, quotaKey, n);
    }

    const number = await nextNumber(req.company.id, table, prefix);
    const doc = await tx(async (client) => {
      const secondary = hasValidUntil ? 'valid_until' : 'due_date';
      const cols = ['company_id', 'customer_id', 'number', 'issue_date', secondary, 'status', 'subtotal', 'tax', 'total', 'notes'];
      const vals = [req.company.id, header.customer_id, number, header.issue_date || new Date().toISOString().slice(0, 10),
        header[secondary], header.status || 'draft', subtotal, tax, total, header.notes];
      const { rows } = await client.query(
        `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`,
        vals
      );
      const row = rows[0];
      for (const item of items) {
        await client.query(
          `INSERT INTO ${itemsTable} (${fk}, description, qty, unit_price) VALUES ($1,$2,$3,$4)`,
          [row.id, item.description, item.qty, item.unit_price]
        );
      }
      return row;
    });
    await audit(req.user.id, 'create', table, doc.id, { total, number });
    res.status(201).json({ item: doc });
  }));

  router.patch(`/${path}/:id`, asyncH(async (req, res) => {
    const id = idParam(req);
    const existing = await one(`SELECT * FROM ${table} WHERE id = $1 AND company_id = $2`, [id, req.company.id]);
    if (!existing) throw notFound();
    const values = cleanFields([
      { name: 'status', type: 'enum', enum: statuses },
      hasValidUntil ? { name: 'valid_until', type: 'date' } : { name: 'due_date', type: 'date' },
      { name: 'notes', max: 2000 },
    ], req.body, { partial: true });
    if (Array.isArray(req.body.items)) {
      const items = validateItems(req.body.items);
      const subtotal = Math.round(items.reduce((s, i) => s + i.qty * i.unit_price, 0) * 100) / 100;
      const tax = Number(existing.tax) || 0;
      values.subtotal = subtotal;
      values.total = Math.round((subtotal + tax) * 100) / 100;
      await tx(async (client) => {
        await client.query(`DELETE FROM ${itemsTable} WHERE ${fk} = $1`, [id]);
        for (const item of items) {
          await client.query(
            `INSERT INTO ${itemsTable} (${fk}, description, qty, unit_price) VALUES ($1,$2,$3,$4)`,
            [id, item.description, item.qty, item.unit_price]
          );
        }
      });
    }
    const keys = Object.keys(values);
    if (!keys.length) throw bad('Nothing to update.');
    const row = await one(
      `UPDATE ${table} SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1} AND company_id = $${keys.length + 2} RETURNING *`,
      [...Object.values(values), id, req.company.id]
    );
    await audit(req.user.id, 'update', table, id, { fields: keys });
    res.json({ item: row });
  }));

  router.delete(`/${path}/:id`, asyncH(async (req, res) => {
    const row = await one(`DELETE FROM ${table} WHERE id = $1 AND company_id = $2 RETURNING id`, [idParam(req), req.company.id]);
    if (!row) throw notFound();
    res.json({ ok: true });
  }));
}

documentRoutes('invoices', 'invoices', 'invoice_items', 'invoice_id', 'INV',
  ['draft', 'sent', 'paid', 'overdue', 'cancelled'], 'invoices_month');
documentRoutes('quotations', 'quotations', 'quotation_items', 'quotation_id', 'QUO',
  ['draft', 'sent', 'accepted', 'declined', 'expired'], null, true);

/* ------------------------------------------------------------------ */
/* Dashboard & reports (all computed from real records)                */
/* ------------------------------------------------------------------ */

router.get('/dashboard', asyncH(async (req, res) => {
  const cid = req.company.id;
  const counts = await one(
    `SELECT
      (SELECT count(*)::int FROM customers WHERE company_id = $1) AS customers,
      (SELECT count(*)::int FROM products WHERE company_id = $1) AS products,
      (SELECT count(*)::int FROM invoices WHERE company_id = $1 AND status <> 'paid' AND status <> 'cancelled') AS open_invoices,
      (SELECT count(*)::int FROM projects WHERE company_id = $1 AND status IN ('active','planned')) AS active_projects,
      (SELECT count(*)::int FROM appointments WHERE company_id = $1 AND starts_at >= now() AND status = 'scheduled') AS upcoming_appointments,
      (SELECT count(*)::int FROM deliveries WHERE company_id = $1 AND status NOT IN ('delivered','cancelled','failed')) AS open_deliveries,
      (SELECT count(*)::int FROM products WHERE company_id = $1 AND kind = 'product' AND stock_qty <= reorder_level AND reorder_level > 0) AS low_stock`,
    [cid]
  );
  const money = await one(
    `SELECT
      COALESCE((SELECT sum(total) FROM sales WHERE company_id = $1 AND status = 'paid' AND sale_date >= date_trunc('month', now())), 0) AS sales_month,
      COALESCE((SELECT sum(amount) FROM expenses WHERE company_id = $1 AND expense_date >= date_trunc('month', now())), 0) AS expenses_month,
      COALESCE((SELECT sum(total) FROM invoices WHERE company_id = $1 AND status IN ('sent','overdue')), 0) AS receivables,
      COALESCE((SELECT sum(total - subtotal) FROM invoices WHERE company_id = $1 AND status = 'paid'), 0) AS tax_collected`,
    [cid]
  );
  const series = await q(
    `WITH months AS (
       SELECT date_trunc('month', now()) - (n || ' months')::interval AS m
         FROM generate_series(0, 5) AS n
     )
     SELECT to_char(m, 'Mon') AS label,
            COALESCE((SELECT sum(total) FROM sales WHERE company_id = $1 AND status = 'paid' AND date_trunc('month', sale_date) = months.m), 0) AS sales,
            COALESCE((SELECT sum(amount) FROM expenses WHERE company_id = $1 AND date_trunc('month', expense_date) = months.m), 0) AS expenses
       FROM months ORDER BY m`,
    [cid]
  );
  const recent = await q(
    `SELECT * FROM (
      SELECT 'sale' AS kind, id, reference AS label, total AS amount, created_at FROM sales WHERE company_id = $1
      UNION ALL
      SELECT 'expense' AS kind, id, description AS label, amount, created_at FROM expenses WHERE company_id = $1
     ) t ORDER BY created_at DESC LIMIT 8`,
    [cid]
  );
  const lowStock = await q(
    `SELECT id, name, stock_qty, reorder_level FROM products
      WHERE company_id = $1 AND kind = 'product' AND reorder_level > 0 AND stock_qty <= reorder_level
      ORDER BY stock_qty LIMIT 6`,
    [cid]
  );
  res.json({
    company: req.company,
    plan: await planFor(cid),
    usage: await usageFor(cid),
    counts,
    money,
    series: series.rows,
    recent: recent.rows,
    lowStock: lowStock.rows,
  });
}));

router.get('/reports', asyncH(async (req, res) => {
  const cid = req.company.id;
  const from = req.query.from || new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const to = req.query.to || new Date().toISOString().slice(0, 10);
  const totals = await one(
    `SELECT
      COALESCE((SELECT sum(total) FROM sales WHERE company_id = $1 AND status='paid' AND sale_date BETWEEN $2 AND $3),0) AS sales,
      COALESCE((SELECT sum(amount) FROM expenses WHERE company_id = $1 AND expense_date BETWEEN $2 AND $3),0) AS expenses,
      COALESCE((SELECT sum(total) FROM invoices WHERE company_id = $1 AND status='paid' AND issue_date BETWEEN $2 AND $3),0) AS invoiced_paid,
      COALESCE((SELECT sum(total) FROM invoices WHERE company_id = $1 AND status IN ('sent','overdue')),0) AS outstanding`,
    [cid, from, to]
  );
  const topProducts = await q(
    `SELECT si.description, sum(si.qty)::float AS qty, sum(si.qty * si.unit_price)::float AS revenue
       FROM sale_items si JOIN sales s ON s.id = si.sale_id
      WHERE s.company_id = $1 AND s.status = 'paid' AND s.sale_date BETWEEN $2 AND $3
      GROUP BY si.description ORDER BY revenue DESC LIMIT 8`,
    [cid, from, to]
  );
  const daily = await q(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day,
            COALESCE((SELECT sum(total) FROM sales WHERE company_id = $1 AND status='paid' AND sale_date = d),0) AS sales,
            COALESCE((SELECT sum(amount) FROM expenses WHERE company_id = $1 AND expense_date = d),0) AS expenses
       FROM generate_series($2::date, $3::date, '1 day') AS d ORDER BY d`,
    [cid, from, to]
  );
  const expenseBreakdown = await q(
    `SELECT COALESCE(category, 'Uncategorised') AS category, sum(amount)::float AS total
       FROM expenses WHERE company_id = $1 AND expense_date BETWEEN $2 AND $3
      GROUP BY 1 ORDER BY total DESC`,
    [cid, from, to]
  );
  res.json({
    from, to,
    totals: {
      sales: Number(totals.sales), expenses: Number(totals.expenses),
      invoiced_paid: Number(totals.invoiced_paid), outstanding: Number(totals.outstanding),
      profit: Number(totals.sales) + Number(totals.invoiced_paid) - Number(totals.expenses),
    },
    topProducts: topProducts.rows,
    daily: daily.rows,
    expenseBreakdown: expenseBreakdown.rows,
  });
}));

export default router;
