import { q, one, audit } from '../db.js';
import { asyncH, bad, idParam, paging, notFound } from './http.js';
import { assertCapacity } from './entitlements.js';

const nowIso = () => new Date().toISOString();

function labelOf(f) {
  return f.label || f.name.replace(/_/g, ' ');
}

export function cleanFields(fields, body, { partial = false } = {}) {
  if (!body || typeof body !== 'object') throw bad('A JSON body is required.');
  const out = {};
  for (const f of fields) {
    const present = Object.prototype.hasOwnProperty.call(body, f.name);
    if (partial && !present) continue;
    let value = present ? body[f.name] : undefined;

    if (value === undefined || value === null || value === '') {
      if (f.required) throw bad(`${labelOf(f)} is required.`);
      if (f.type === 'bool') { out[f.name] = false; continue; }
      out[f.name] = f.default !== undefined ? f.default : null;
      continue;
    }

    switch (f.type) {
      case 'number':
      case 'int': {
        const num = Number(value);
        if (!Number.isFinite(num)) throw bad(`${labelOf(f)} must be a number.`);
        if (f.type === 'int' && !Number.isInteger(num)) throw bad(`${labelOf(f)} must be a whole number.`);
        if (f.min !== undefined && num < f.min) throw bad(`${labelOf(f)} must be at least ${f.min}.`);
        if (f.max !== undefined && num > f.max) throw bad(`${labelOf(f)} must be at most ${f.max}.`);
        out[f.name] = num;
        break;
      }
      case 'bool':
        out[f.name] = value === true || value === 'true' || value === 1 || value === '1';
        break;
      case 'enum':
        if (!f.enum.includes(value)) throw bad(`${labelOf(f)} must be one of: ${f.enum.join(', ')}.`);
        out[f.name] = value;
        break;
      case 'date':
      case 'datetime': {
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) throw bad(`${labelOf(f)} must be a valid date.`);
        out[f.name] = value;
        break;
      }
      case 'json':
        out[f.name] = typeof value === 'string' ? JSON.parse(value) : value;
        break;
      default: {
        const str = String(value).trim();
        if (f.required && !str) throw bad(`${labelOf(f)} is required.`);
        if (f.max && str.length > f.max) throw bad(`${labelOf(f)} must be ${f.max} characters or fewer.`);
        out[f.name] = str;
      }
    }
  }
  return out;
}

/**
 * Builds standard company-scoped CRUD routes for a table.
 * Every query is filtered by company_id, so data never leaks across workspaces.
 */
export function companyResource(router, config) {
  const {
    path, table, fields, searchColumns = [], orderBy = 'created_at DESC',
    quotaKey, countSql, beforeWrite, allowedUpdateFields,
  } = config;

  const updateFields = allowedUpdateFields
    ? fields.filter((f) => allowedUpdateFields.includes(f.name))
    : fields;

  router.get(`/${path}`, asyncH(async (req, res) => {
    const { limit, offset, page } = paging(req);
    const params = [req.company.id];
    const where = ['company_id = $1'];

    if (req.query.q && searchColumns.length) {
      params.push(`%${String(req.query.q).slice(0, 80)}%`);
      where.push(`(${searchColumns.map((c) => `${c} ILIKE $${params.length}`).join(' OR ')})`);
    }
    for (const f of fields.filter((x) => x.type === 'enum' || x.type === 'bool')) {
      const raw = req.query[f.name];
      if (raw === undefined || raw === '') continue;
      params.push(f.type === 'bool' ? raw === 'true' : raw);
      where.push(`${f.name} = $${params.length}`);
    }
    const total = await one(`SELECT count(*)::int AS n FROM ${table} WHERE ${where.join(' AND ')}`, params);
    params.push(limit, offset);
    const rows = await q(
      `SELECT * FROM ${table} WHERE ${where.join(' AND ')}
       ORDER BY ${orderBy} LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    res.json({ items: rows.rows, total: total.n, page, limit });
  }));

  router.get(`/${path}/:id`, asyncH(async (req, res) => {
    const row = await one(`SELECT * FROM ${table} WHERE id = $1 AND company_id = $2`, [idParam(req), req.company.id]);
    if (!row) throw notFound();
    res.json({ item: row });
  }));

  router.post(`/${path}`, asyncH(async (req, res) => {
    const values = cleanFields(fields, req.body);
    if (quotaKey) {
      const sql = countSql || `SELECT count(*)::int AS n FROM ${table} WHERE company_id = $1`;
      const { n } = await one(sql, [req.company.id]);
      await assertCapacity(req.company.id, quotaKey, n);
    }
    if (beforeWrite) await beforeWrite(values, req);
    const cols = ['company_id', ...Object.keys(values)];
    const params = [req.company.id, ...Object.values(values)];
    const row = await one(
      `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`,
      params
    );
    await audit(req.user.id, 'create', table, row.id, { company_id: req.company.id });
    res.status(201).json({ item: row });
  }));

  router.patch(`/${path}/:id`, asyncH(async (req, res) => {
    const id = idParam(req);
    const existing = await one(`SELECT * FROM ${table} WHERE id = $1 AND company_id = $2`, [id, req.company.id]);
    if (!existing) throw notFound();
    const values = cleanFields(updateFields, req.body, { partial: true });
    const keys = Object.keys(values);
    if (!keys.length) throw bad('Nothing to update.');
    if (beforeWrite) await beforeWrite(values, req, existing);
    const row = await one(
      `UPDATE ${table} SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1} AND company_id = $${keys.length + 2} RETURNING *`,
      [...Object.values(values), id, req.company.id]
    );
    await audit(req.user.id, 'update', table, id, { company_id: req.company.id, fields: keys });
    res.json({ item: row });
  }));

  router.delete(`/${path}/:id`, asyncH(async (req, res) => {
    const id = idParam(req);
    const row = await one(`DELETE FROM ${table} WHERE id = $1 AND company_id = $2 RETURNING id`, [id, req.company.id]);
    if (!row) throw notFound();
    await audit(req.user.id, 'delete', table, id, { company_id: req.company.id });
    res.json({ ok: true });
  }));

  return router;
}

export function lineItemsTotals(items) {
  let subtotal = 0;
  for (const item of items) {
    const qty = Number(item.qty);
    const price = Number(item.unit_price);
    if (!Number.isFinite(qty) || qty <= 0) throw bad('Each line needs a quantity greater than zero.');
    if (!Number.isFinite(price) || price < 0) throw bad('Each line needs a valid unit price.');
    subtotal += qty * price;
  }
  return Math.round(subtotal * 100) / 100;
}

export function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw bad('Add at least one line item.');
  if (items.length > 200) throw bad('Too many line items.');
  return items.map((item) => {
    const description = String(item.description || '').trim();
    if (!description) throw bad('Every line needs a description.');
    const qty = Number(item.qty);
    const unit_price = Number(item.unit_price);
    if (!Number.isFinite(qty) || qty <= 0) throw bad('Line quantities must be greater than zero.');
    if (!Number.isFinite(unit_price) || unit_price < 0) throw bad('Line prices must be zero or more.');
    return {
      description: description.slice(0, 300),
      qty,
      unit_price,
      product_id: item.product_id ? Number(item.product_id) : null,
    };
  });
}

export { nowIso };
