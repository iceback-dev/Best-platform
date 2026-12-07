import { one } from '../db.js';
import { paymentRequired } from './http.js';

function mergeLimits(base, extra) {
  const limits = { ...(base || {}) };
  for (const [key, value] of Object.entries(extra || {})) {
    if (typeof value === 'number' && typeof limits[key] === 'number') limits[key] += value;
    else limits[key] = value;
  }
  return limits;
}

export async function planFor(companyId) {
  const company = await one('SELECT extra_limits FROM companies WHERE id = $1', [companyId]);
  let row = await one(
    `SELECT p.code, p.name, p.limits, p.features, p.price_monthly, p.price_yearly, p.custom_pricing,
            s.status, s.cycle, s.current_period_end, s.started_at
       FROM subscriptions s JOIN plans p ON p.code = s.plan_code
      WHERE s.company_id = $1 AND s.status = 'active'
      ORDER BY s.started_at DESC LIMIT 1`,
    [companyId]
  );
  if (!row) {
    row = await one("SELECT code, name, limits, features, price_monthly, price_yearly, custom_pricing FROM plans WHERE code = 'free'");
  }
  return {
    code: row.code,
    name: row.name,
    price_monthly: row.price_monthly,
    price_yearly: row.price_yearly,
    custom_pricing: row.custom_pricing,
    features: row.features,
    limits: mergeLimits(row.limits, company?.extra_limits),
    subscription: row.status ? { status: row.status, cycle: row.cycle, current_period_end: row.current_period_end, started_at: row.started_at } : null,
  };
}

export async function limitFor(companyId, key) {
  const plan = await planFor(companyId);
  const value = plan.limits?.[key];
  return typeof value === 'number' ? value : null;
}

export async function assertCapacity(companyId, key, current) {
  const max = await limitFor(companyId, key);
  if (max === null) return;
  if (current >= max) {
    const plan = await planFor(companyId);
    throw paymentRequired(
      `Your ${plan.name} plan allows ${max} ${key.replace(/_/g, ' ')}. Upgrade to add more.`,
      { key, limit: max, current, plan: plan.code }
    );
  }
}

export async function assertFeature(companyId, key) {
  const plan = await planFor(companyId);
  const value = plan.limits?.[key];
  if (value === false || value === 0) {
    throw paymentRequired(`This feature is not included in your ${plan.name} plan.`, { key, plan: plan.code });
  }
  return true;
}

export async function usageFor(companyId) {
  const row = await one(
    `SELECT
      (SELECT count(*) FROM customers WHERE company_id = $1) AS customers,
      (SELECT count(*) FROM products WHERE company_id = $1) AS products,
      (SELECT count(*) FROM invoices WHERE company_id = $1 AND created_at >= date_trunc('month', now())) AS invoices_month,
      (SELECT count(*) FROM company_members WHERE company_id = $1) AS members,
      (SELECT count(*) FROM ai_usage WHERE company_id = $1 AND created_at >= date_trunc('day', now())) AS ai_today,
      (SELECT count(*) FROM ai_usage WHERE company_id = $1 AND created_at >= date_trunc('month', now())) AS ai_month`,
    [companyId]
  );
  return {
    customers: Number(row.customers),
    products: Number(row.products),
    invoices_month: Number(row.invoices_month),
    members: Number(row.members),
    ai_today: Number(row.ai_today),
    ai_month: Number(row.ai_month),
  };
}
