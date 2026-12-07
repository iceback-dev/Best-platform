'use strict';
const { db, migrate } = require('./db');
const { hashPassword } = require('./auth');

const PLANS = [
  {
    code: 'free', name: 'Free', price_month: 0, price_year: 0, sort: 1,
    tagline: 'Start free, forever.',
    limits: { workspaces: 1, team: 1, customers: 50, products: 50, invoices_month: 10, ai_day: 10, ai_month: 300, storage_mb: 100, posts_month: 30, creatives: 5, ads_active: 1, verification_month: 1 },
    features: ['1 workspace', '50 customers', '50 products', '10 invoices a month', '10 AI questions a day', '100 MB storage', 'Basic dashboard and reports'],
  },
  {
    code: 'starter', name: 'Starter', price_month: 5, price_year: 50, sort: 2,
    tagline: 'For the hustler getting organised.',
    limits: { workspaces: 1, team: 3, customers: 1000, products: 1000, invoices_month: 100, ai_day: 50, ai_month: 500, storage_mb: 2048, posts_month: 300, creatives: 50, ads_active: 2, verification_month: 2 },
    features: ['3 team members', '1,000 customers', '1,000 products', '500 AI questions a month', '2 GB storage', 'Inventory, invoices, quotations', 'Basic marketing and monthly reports'],
  },
  {
    code: 'professional', name: 'Professional', price_month: 15, price_year: 150, sort: 3,
    tagline: 'For growing teams that sell every day.',
    limits: { workspaces: 1, team: 10, customers: 10000, products: 10000, invoices_month: 1000, ai_day: 100, ai_month: 2000, storage_mb: 10240, posts_month: 1000, creatives: 200, ads_active: 5, verification_month: 5 },
    features: ['10 team members', '10,000 customers and products', '2,000 AI questions a month', '10 GB storage', 'Advanced inventory, suppliers, projects', 'Marketing campaigns', 'Advanced reports and priority support'],
  },
  {
    code: 'unlimited', name: 'ICEBACK Unlimited', price_month: 30, price_year: 300, sort: 4,
    tagline: 'Multiple branches, payroll and automation.',
    limits: { workspaces: 5, team: 30, customers: 50000, products: 50000, invoices_month: 5000, ai_day: 250, ai_month: 5000, storage_mb: 51200, posts_month: 5000, creatives: 1000, ads_active: 20, verification_month: 20 },
    features: ['30 team members', '50,000 customers and products', '5,000 AI questions a month', '50 GB storage', 'Multiple branches', 'Advanced AI and payroll records', 'Business automation and advanced integrations'],
  },
  {
    code: 'enterprise', name: 'Enterprise', price_month: 0, price_year: 0, sort: 5, is_enterprise: 1,
    tagline: 'Custom capacity, custom support.',
    limits: { workspaces: -1, team: -1, customers: -1, products: -1, invoices_month: -1, ai_day: -1, ai_month: -1, storage_mb: -1, posts_month: -1, creatives: -1, ads_active: -1, verification_month: -1 },
    features: ['Custom capacity and AI allowance', 'Multiple companies', 'API access and custom integrations', 'Advanced permissions', 'Dedicated onboarding and enterprise support'],
  },
];

const CATEGORIES = [
  ['phones', 'Phones', 'Electronics'], ['electronics', 'Electronics', 'Electronics'],
  ['computers', 'Computers', 'Electronics'], ['clothes', 'Clothes', 'Fashion'],
  ['shoes', 'Shoes', 'Fashion'], ['furniture', 'Furniture', 'Home'],
  ['vehicles', 'Vehicles', 'Motoring'], ['building-materials', 'Building materials', 'Home'],
  ['food-groceries', 'Food & groceries', 'Daily'], ['beauty', 'Beauty products', 'Daily'],
  ['appliances', 'Home appliances', 'Home'], ['digital-products', 'Digital products', 'Digital'],
  ['software', 'Software', 'Digital'], ['websites', 'Websites', 'Digital'],
  ['business-services', 'Business services', 'Services'], ['professional-services', 'Professional services', 'Services'],
  ['freelance-services', 'Freelance services', 'Services'], ['jobs-gigs', 'Jobs & gigs', 'Services'],
];

const AD_PACKAGES = [
  {
    code: 'starter-ad', name: 'STARTER AD', price: 5, days: 7, sort: 1,
    placements: ['feed'], campaign_limit: 1, creative_limit: 1, budget_max: 20, cpc: 0.05,
    features: ['1 active campaign', '7 days', 'Content feed placement', '1 creative', 'Budget up to $20', 'Impressions, clicks and CTR'],
  },
  {
    code: 'business-ad', name: 'BUSINESS AD', price: 15, days: 14, sort: 2,
    placements: ['home', 'feed', 'marketplace'], campaign_limit: 2, creative_limit: 3, budget_max: 60, cpc: 0.08,
    features: ['2 active campaigns', '14 days', 'Homepage, feed and marketplace', '3 creatives', 'Budget up to $60', 'Audience targeting and reports'],
  },
  {
    code: 'professional-ad', name: 'PROFESSIONAL AD', price: 35, days: 30, sort: 3,
    placements: ['home', 'app_home', 'feed', 'marketplace', 'directory'], campaign_limit: 5, creative_limit: 5, budget_max: 150, cpc: 0.1,
    features: ['5 active campaigns', '30 days', 'App, directory and marketplace', '5 creatives', 'Budget up to $150', 'Full performance reports'],
  },
  {
    code: 'premium-ad', name: 'PREMIUM AD', price: 75, days: 30, sort: 4,
    placements: ['home', 'app_home', 'feed', 'marketplace', 'directory', 'category', 'search'], campaign_limit: 10, creative_limit: 10, budget_max: 400, cpc: 0.12,
    features: ['10 active campaigns', '30 days', 'Category and sponsored search', '10 creatives', 'Budget up to $400', 'Priority review'],
  },
  {
    code: 'enterprise-ad', name: 'ENTERPRISE AD', price: 200, days: 90, sort: 5,
    placements: ['home', 'app_home', 'feed', 'marketplace', 'directory', 'category', 'search', 'ads_section'], campaign_limit: 25, creative_limit: 25, budget_max: 2000, cpc: 0.15,
    features: ['25 active campaigns', '90 days', 'Every placement', '25 creatives', 'Budget up to $2,000', 'Dedicated campaign support'],
  },
];

const LISTINGS = [
  ['Samsung Galaxy A15 128GB', 'phones', 165, 'new', 'Dual SIM, 6.5" display, sealed box with 12-month warranty. Free delivery in Harare.', 'Harare'],
  ['iPhone 12 Pro 128GB — excellent', 'phones', 420, 'used', 'Battery health 89%. Includes charger and protective case. Verified seller.', 'Bulawayo'],
  ['HP EliteBook 840 G6', 'computers', 385, 'used', 'Core i5, 16GB RAM, 512GB SSD. Ideal for accounting and design work.', 'Harare'],
  ['Dell 24" IPS Monitor', 'electronics', 118, 'new', 'Full HD, HDMI + DisplayPort, height adjustable stand. Boxed.', 'Harare'],
  ['Solar inverter 3kVA hybrid', 'electronics', 340, 'new', 'Pure sine wave with MPPT controller. Load-shedding ready.', 'Mutare'],
  ['Office desk — solid wood', 'furniture', 95, 'used', '1.6m desk with two drawers. Minor scratch on the left panel.', 'Harare'],
  ['Toyota Hiace 2008 — fleet ready', 'vehicles', 8900, 'used', 'Diesel, 2.5L, service history available. Inspection welcome.', 'Harare'],
  ['50kg cement — bulk pallet', 'building-materials', 7.5, 'new', 'Priced per bag, minimum 20 bags. Delivery arranged for Harare.', 'Chitungwiza'],
  ['Fresh farm eggs — tray of 30', 'food-groceries', 4.2, 'new', 'Collected daily from a local farm. Same-day delivery in Harare.', 'Harare'],
  ['Shea butter body cream 250ml', 'beauty', 8, 'new', 'Locally made, unrefined shea with baobab oil. Wholesale available.', 'Bulawayo'],
  ['Defy 4-plate stove', 'appliances', 265, 'new', 'Electric stove with oven, 2-year manufacturer warranty.', 'Gweru'],
  ['Restaurant POS starter kit', 'software', 120, 'new', 'Menu, tables, receipts and daily sales reports. Includes setup call.', 'Digital'],
  ['Business website — 5 pages', 'websites', 180, 'new', 'Mobile-first website with contact form and WhatsApp button. 7-day delivery.', 'Digital'],
  ['Bookkeeping service — monthly', 'professional-services', 45, 'new', 'Monthly bookkeeping, reconciliations and a simple profit report.', 'Remote'],
  ['Logo and brand kit', 'digital-products', 65, 'new', 'Three logo concepts, colour palette, fonts and social templates.', 'Digital'],
  ['Borehole repair and servicing', 'business-services', 60, 'new', 'Pump servicing, pipe repair and tank installation. Callout from $60.', 'Harare'],
];

const COURSES = [
  ['Business basics for first-time owners', 'business', 'Beginner', 12, 150, 'Turn an idea into a simple, profitable business with clean records.'],
  ['Digital marketing with WhatsApp', 'marketing', 'Beginner', 9, 110, 'Build a customer list, write offers and sell without a big budget.'],
  ['Financial literacy for hustlers', 'finance', 'Beginner', 10, 120, 'Separate business and personal money, price properly and track profit.'],
  ['Inventory and stock control', 'business', 'Intermediate', 8, 95, 'Avoid stock-outs and dead stock with simple reorder rules.'],
  ['Introduction to coding', 'technology', 'Beginner', 14, 210, 'HTML, CSS and JavaScript foundations with practical exercises.'],
  ['AI for small business', 'technology', 'Beginner', 7, 85, 'Use AI safely for marketing copy, customer replies and planning.'],
  ['Customer service excellence', 'business', 'Intermediate', 6, 70, 'Handle complaints, keep customers and earn referrals.'],
  ['Getting paid on time', 'finance', 'Intermediate', 5, 60, 'Invoicing, follow-up scripts and credit rules that protect cash flow.'],
];

const JOBS = [
  ['Sales Representative', 'Chiedza Traders', 'Harare', 'Full-time', '$250 - $400 / month', 'Grow retail accounts in Harare. Commission on target.'],
  ['Bookkeeper (part-time)', 'Kufamba Logistics', 'Remote', 'Part-time', '$180 / month', 'Weekly reconciliations and monthly reports. Excel required.'],
  ['Delivery Driver', 'Kufamba Logistics', 'Bulawayo', 'Full-time', '$220 / month + fuel', 'Valid class 4 licence, 3 years experience.'],
  ['Social Media Assistant', 'ICEBACK Digital', 'Remote', 'Contract', '$150 / month', 'Plan and schedule content for small business clients.'],
  ['Junior Web Developer', 'ICEBACK Digital', 'Harare / Remote', 'Full-time', 'Negotiable', 'JavaScript and CSS. Portfolio required. No payment to apply.'],
];

function upsertPlans() {
  const stmt = db.prepare(
    `INSERT INTO plans (code, name, price_month, price_year, currency, tagline, limits_json, features_json, sort, is_enterprise)
     VALUES (?, ?, ?, ?, 'USD', ?, ?, ?, ?, ?)
     ON CONFLICT(code) DO UPDATE SET name=excluded.name, price_month=excluded.price_month, price_year=excluded.price_year,
       tagline=excluded.tagline, limits_json=excluded.limits_json, features_json=excluded.features_json, sort=excluded.sort, is_enterprise=excluded.is_enterprise`
  );
  for (const p of PLANS) {
    stmt.run(p.code, p.name, p.price_month, p.price_year, p.tagline, JSON.stringify(p.limits), JSON.stringify(p.features), p.sort, p.is_enterprise || 0);
  }
}

function upsertAdPackages() {
  const stmt = db.prepare(
    `INSERT INTO ad_packages (code, name, price, days, placements_json, campaign_limit, creative_limit, budget_max, cpc, features_json, sort, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
     ON CONFLICT(code) DO UPDATE SET name=excluded.name, price=excluded.price, days=excluded.days,
       placements_json=excluded.placements_json, campaign_limit=excluded.campaign_limit, creative_limit=excluded.creative_limit,
       budget_max=excluded.budget_max, cpc=excluded.cpc, features_json=excluded.features_json, sort=excluded.sort`
  );
  for (const p of AD_PACKAGES) {
    stmt.run(p.code, p.name, p.price, p.days, JSON.stringify(p.placements), p.campaign_limit, p.creative_limit, p.budget_max, p.cpc, JSON.stringify(p.features), p.sort);
  }
}

/** Every existing account gets a social profile, including accounts created before this module. */
function ensureProfiles() {
  const users = db.prepare('SELECT u.id, u.name FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE p.user_id IS NULL').all();
  for (const u of users) {
    const base = String(u.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 18) || `user${u.id}`;
    let username = base;
    let i = 1;
    while (db.prepare('SELECT 1 FROM profiles WHERE username = ?').get(username)) username = `${base}${++i}`.slice(0, 28);
    db.prepare('INSERT INTO profiles (user_id, username, display_name) VALUES (?, ?, ?)').run(u.id, username, u.name || username);
  }
}

function upsertCategories() {
  const stmt = db.prepare(
    `INSERT INTO categories (slug, name, group_name, sort) VALUES (?, ?, ?, ?)
     ON CONFLICT(slug) DO UPDATE SET name=excluded.name, group_name=excluded.group_name`
  );
  CATEGORIES.forEach(([slug, name, group], i) => stmt.run(slug, name, group, i));
}

function seedDemo() {
  const existing = db.prepare('SELECT COUNT(*) AS n FROM users').get();
  if (existing.n > 0) return false;

  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, role, phone, country, avatar_hue) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const adminId = Number(insertUser.run('ICEBACK Admin', 'admin@iceback.co.zw', hashPassword('Iceback#2026'), 'admin', '+263788377887', 'ZW', 235).lastInsertRowid);
  const demoId = Number(insertUser.run('Tendai Moyo', 'demo@iceback.co.zw', hashPassword('Demo1234'), 'user', '+263771234567', 'ZW', 265).lastInsertRowid);

  const companyId = Number(
    db
      .prepare('INSERT INTO companies (name, industry, currency, owner_id) VALUES (?, ?, ?, ?)')
      .run('Chiedza Traders', 'retail', 'USD', demoId).lastInsertRowid
  );
  db.prepare('INSERT INTO memberships (company_id, user_id, role) VALUES (?, ?, ?)').run(companyId, demoId, 'owner');
  db.prepare('INSERT INTO memberships (company_id, user_id, role) VALUES (?, ?, ?)').run(companyId, adminId, 'admin');
  const proPlan = db.prepare("SELECT id FROM plans WHERE code = 'professional'").get();
  const renews = new Date(Date.now() + 21 * 864e5).toISOString().slice(0, 10);
  db.prepare(
    "INSERT INTO subscriptions (company_id, plan_id, status, period, amount, renews_at) VALUES (?, ?, 'active', 'month', 15, ?)"
  ).run(companyId, proPlan.id, renews);

  const customers = [
    ['Rudo Supermarket', '+263772111222', 'orders@rudo.example', 'Buys in bulk every Monday.'],
    ['Tarisai Ncube', '+263773222333', 'tarisai@example.com', 'Prefers WhatsApp updates.'],
    ['Mabvuku Hardware', '+263774333444', 'sales@mabvuku.example', 'Credit terms 14 days.'],
    ['Blessing Chikafu', '+263775444555', 'blessing@example.com', ''],
    ['Kufamba Logistics', '+263776555666', 'accounts@kufamba.example', 'Monthly account.'],
    ['Shamiso Dube', '+263777666777', 'shamiso@example.com', 'Wedding order in December.'],
    ['Greenfield School', '+263778777888', 'admin@greenfield.example', 'Purchase orders required.'],
    ['Farai Mutasa', '+263779888999', 'farai@example.com', ''],
  ];
  const custStmt = db.prepare('INSERT INTO customers (company_id, name, phone, email, notes) VALUES (?, ?, ?, ?, ?)');
  const customerIds = customers.map((c) => Number(custStmt.run(companyId, c[0], c[1], c[2], c[3]).lastInsertRowid));

  const products = [
    ['Rice 10kg', 'RIC-10', 'Groceries', 14.5, 11, 42, 10, 'bag'],
    ['Cooking oil 2L', 'OIL-2L', 'Groceries', 4.2, 3.1, 8, 12, 'btl'],
    ['Sugar 2kg', 'SUG-2', 'Groceries', 2.8, 2.1, 65, 20, 'pkt'],
    ['Washing powder 1kg', 'WAS-1', 'Household', 3.5, 2.6, 3, 8, 'pkt'],
    ['Maize meal 10kg', 'MAI-10', 'Groceries', 9.8, 7.4, 24, 10, 'bag'],
    ['Cement 50kg', 'CEM-50', 'Building', 7.9, 6.4, 120, 30, 'bag'],
    ['Paint 5L white', 'PAI-5W', 'Building', 22, 17, 14, 6, 'tin'],
    ['Padlock heavy duty', 'PAD-HD', 'Hardware', 5.5, 3.8, 40, 10, 'pcs'],
    ['Wheelbarrow', 'WHE-1', 'Hardware', 38, 29, 6, 3, 'pcs'],
    ['Delivery service (local)', 'SRV-DEL', 'Services', 5, 0, 999, 0, 'trip'],
  ];
  const prodStmt = db.prepare(
    'INSERT INTO products (company_id, name, sku, category, price, cost, stock, low_stock, unit) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const productIds = products.map((p) => Number(prodStmt.run(companyId, p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7]).lastInsertRowid));

  const today = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  const inv = (n, cust, status, daysAgo, items) => {
    const issue = new Date(today.getTime() - daysAgo * 864e5);
    const due = new Date(issue.getTime() + 14 * 864e5);
    const subtotal = items.reduce((s, it) => s + it[1] * it[2], 0);
    const tax = Math.round(subtotal * 0.15 * 100) / 100;
    const total = Math.round((subtotal + tax) * 100) / 100;
    const id = Number(
      db
        .prepare(
          'INSERT INTO invoices (company_id, customer_id, number, status, issue_date, due_date, subtotal, tax, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(companyId, cust, n, status, iso(issue), iso(due), subtotal, tax, total).lastInsertRowid
    );
    const itemStmt = db.prepare('INSERT INTO invoice_items (invoice_id, description, qty, unit_price, line_total) VALUES (?, ?, ?, ?, ?)');
    for (const [desc, qty, price] of items) itemStmt.run(id, desc, qty, price, qty * price);
    return { id, total };
  };
  inv('INV-1001', customerIds[0], 'paid', 26, [['Rice 10kg', 30, 14.5], ['Cooking oil 2L', 24, 4.2]]);
  inv('INV-1002', customerIds[2], 'paid', 19, [['Cement 50kg', 80, 7.9]]);
  inv('INV-1003', customerIds[4], 'sent', 11, [['Delivery service (local)', 12, 5]]);
  inv('INV-1004', customerIds[6], 'overdue', 24, [['Sugar 2kg', 30, 2.8], ['Maize meal 10kg', 8, 9.8]]);
  inv('INV-1005', customerIds[1], 'draft', 1, [['Washing powder 1kg', 6, 3.5]]);

  // Earlier months, so the dashboard trend shows real history rather than one bar.
  [[158, 24], [128, 30], [98, 36], [68, 42], [38, 48]].forEach(([days, bags], i) => {
    inv(`INV-09${i + 1}`, customerIds[(i + 2) % customerIds.length], 'paid', days, [
      ['Cement 50kg', bags, 7.9],
      ['Rice 10kg', 8 + i * 2, 14.5],
    ]);
  });

  const expStmt = db.prepare('INSERT INTO expenses (company_id, title, category, amount, spent_at) VALUES (?, ?, ?, ?, ?)');
  const exp = [
    ['Shop rent — November', 'Rent', 320, 34],
    ['Fuel and deliveries', 'Transport', 68, 27],
    ['Stock purchase — groceries', 'Stock', 240, 22],
    ['ZESA prepaid units', 'Utilities', 45, 15],
    ['Staff wages — 2 assistants', 'Salaries', 300, 10],
    ['Airtime and data', 'Utilities', 18, 4],
  ];
  const olderExpenses = [
    ['Shop rent — earlier month', 'Rent', 320, 128],
    ['Stock purchase — earlier month', 'Stock', 260, 96],
    ['Fuel and deliveries', 'Transport', 74, 64],
    ['Staff wages — earlier month', 'Salaries', 300, 35],
  ];
  for (const [title, cat, amount, days] of olderExpenses) exp.push([title, cat, amount, days]);
  for (const [title, cat, amount, days] of exp) {
    expStmt.run(companyId, title, cat, amount, iso(new Date(today.getTime() - days * 864e5)));
  }

  const listingStmt = db.prepare(
    'INSERT INTO listings (seller_id, title, category_slug, price, currency, condition, description, stock, status, featured, rating, reviews_count, location) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  LISTINGS.forEach((l, i) => {
    const rating = Math.round((4.2 + ((i * 7) % 8) / 10) * 10) / 10;
    listingStmt.run(demoId, l[0], l[1], l[2], 'USD', l[3], l[4], l[0].includes('cement') ? 500 : 3 + (i % 9), 'active', i % 5 === 0 ? 1 : 0, rating, 3 + ((i * 5) % 27), l[5]);
  });

  const courseStmt = db.prepare('INSERT INTO courses (title, slug, category, level, lessons, minutes, description) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const c of COURSES) courseStmt.run(c[0], c[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), c[1], c[2], c[3], c[4], c[5]);

  const jobStmt = db.prepare('INSERT INTO jobs (title, company, location, type, salary, description) VALUES (?, ?, ?, ?, ?, ?)');
  for (const j of JOBS) jobStmt.run(...j);

  const notifStmt = db.prepare('INSERT INTO notifications (user_id, title, body, read) VALUES (?, ?, ?, ?)');
  notifStmt.run(demoId, 'Welcome to ICEBACK Business Cloud', 'Your Professional workspace is ready. Start with your first customer.', 0);
  notifStmt.run(demoId, 'INV-1004 is overdue', 'Greenfield School has an overdue invoice of $94.68.', 0);
  notifStmt.run(demoId, 'Low stock alert', 'Washing powder 1kg is down to 3 units.', 1);

  db.prepare('INSERT INTO enrollments (user_id, course_id, progress) VALUES (?, (SELECT id FROM courses WHERE slug = ?), ?)').run(
    demoId, 'digital-marketing-with-whatsapp', 35
  );

  return { adminId, demoId, companyId, productIds };
}

function seed() {
  migrate();
  upsertPlans();
  upsertAdPackages();
  upsertCategories();
  const result = seedDemo();
  ensureProfiles();
  return result;
}

if (require.main === module) {
  const r = seed();
  console.log(r ? 'Seed complete: demo workspace created.' : 'Seed skipped: data already present. Plans and categories synced.');
}

module.exports = { seed, PLANS, CATEGORIES };
