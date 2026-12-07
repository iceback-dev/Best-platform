'use strict';
const { db } = require('./db');

const FREE_LIMITS = {
  customers: 50, products: 50, invoices_month: 10, ai_day: 10, ai_month: 300,
  posts_month: 30, creatives: 5, ads_active: 1, verification_month: 1,
};

/** The signed-in company's plan, limits and features (server-side source of truth). */
function planLimits(companyId) {
  const row = db
    .prepare(
      `SELECT p.code, p.name, p.limits_json, p.features_json, p.price_month, p.price_year, s.period, s.status, s.renews_at
         FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.company_id = ?`
    )
    .get(companyId);
  if (!row) {
    return { code: 'free', name: 'Free', limits: { ...FREE_LIMITS }, features: [] };
  }
  let limits = {};
  try { limits = JSON.parse(row.limits_json || '{}'); } catch { limits = {}; }
  let features = [];
  try { features = JSON.parse(row.features_json || '[]'); } catch { features = []; }
  return {
    code: row.code,
    name: row.name,
    limits: { ...FREE_LIMITS, ...limits },
    features,
    period: row.period,
    status: row.status,
    renewsAt: row.renews_at,
    priceMonth: row.price_month,
    priceYear: row.price_year,
  };
}

/** True when the plan allows another item; -1 means unlimited. */
function withinLimit(used, cap) {
  return cap === undefined || cap === null || cap < 0 || used < cap;
}

module.exports = { planLimits, withinLimit, FREE_LIMITS };
