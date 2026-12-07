import { pool } from './db.js';

// Reference / configuration data only. No demo users, customers, sales,
// payments or analytics are ever inserted here.

const PLANS = [
  {
    code: 'free', name: 'Free', monthly: 0, yearly: 0, sort: 1,
    limits: { customers: 50, products: 50, invoices_month: 10, ai_daily: 10, ai_monthly: 300, storage_mb: 100, members: 1, branches: 1, projects: 2 },
    features: ['1 workspace', 'Basic dashboard', 'Basic business reports', 'Basic sales records', 'Basic business assistant'],
  },
  {
    code: 'starter', name: 'Starter', monthly: 5, yearly: 50, sort: 2,
    limits: { customers: 1000, products: 1000, invoices_month: 500, ai_daily: 40, ai_monthly: 500, storage_mb: 2048, members: 3, branches: 1, projects: 20 },
    features: ['3 team members', 'Inventory', 'Invoices & quotations', 'Sales and expenses', 'Basic marketing', 'Monthly reports'],
  },
  {
    code: 'professional', name: 'Professional', monthly: 15, yearly: 150, sort: 3,
    limits: { customers: 10000, products: 10000, invoices_month: 5000, ai_daily: 120, ai_monthly: 2000, storage_mb: 10240, members: 10, branches: 3, projects: 200 },
    features: ['10 team members', 'Advanced inventory', 'Employee & supplier management', 'Projects & bookings', 'Marketing campaigns', 'Advanced reports', 'Priority support'],
  },
  {
    code: 'unlimited', name: 'ICEBACK Unlimited', monthly: 30, yearly: 300, sort: 4,
    limits: { customers: 50000, products: 50000, invoices_month: 25000, ai_daily: 300, ai_monthly: 5000, storage_mb: 51200, members: 30, branches: 10, projects: 2000 },
    features: ['30 team members', 'Multiple branches', 'Advanced AI', 'Payroll records', 'Advanced financial analytics', 'Business automation', 'Priority support'],
  },
  {
    code: 'enterprise', name: 'Enterprise', monthly: 0, yearly: 0, sort: 5, custom: true,
    limits: { customers: 1000000, products: 1000000, invoices_month: 1000000, ai_daily: 10000, ai_monthly: 300000, storage_mb: 1024000, members: 500, branches: 100, projects: 100000, api_access: true },
    features: ['Custom capacity', 'Multiple companies', 'API access', 'Custom integrations', 'Advanced permissions', 'Dedicated onboarding', 'Enterprise support'],
  },
];

const CATEGORIES = [
  'Phones', 'Electronics', 'Computers', 'Clothes', 'Shoes', 'Furniture', 'Vehicles',
  'Building materials', 'Food and groceries', 'Beauty products', 'Home appliances',
  'Digital products', 'Software', 'Websites', 'Business services', 'Professional services',
  'Freelance services', 'Jobs and gigs',
];

const AD_PACKAGES = [
  { code: 'starter_ad', name: 'Starter Ad', price: 5, days: 7, placements: ['feed'], limit: 1, sort: 1, description: 'One sponsored post in the content feed for 7 days.' },
  { code: 'business_ad', name: 'Business Ad', price: 15, days: 14, placements: ['home', 'feed'], limit: 2, sort: 2, description: 'Homepage and feed placement for 14 days.' },
  { code: 'professional_ad', name: 'Professional Ad', price: 35, days: 30, placements: ['home', 'feed', 'marketplace'], limit: 3, sort: 3, description: 'Three placements for 30 days.' },
  { code: 'premium_ad', name: 'Premium Ad', price: 75, days: 30, placements: ['home', 'feed', 'marketplace', 'directory'], limit: 5, sort: 4, description: 'All placements plus directory listing for 30 days.' },
  { code: 'enterprise_ad', name: 'Enterprise Ad', price: 200, days: 90, placements: ['home', 'feed', 'marketplace', 'directory', 'search'], limit: 10, sort: 5, description: 'Every placement including sponsored search for 90 days.' },
];

const ADDONS = [
  { code: 'storage_10gb', name: 'Extra 10 GB storage', price: 5, billing: 'recurring', grants: { storage_mb: 10240 }, sort: 1 },
  { code: 'ai_1000', name: 'Extra 1,000 AI questions', price: 5, billing: 'one_time', grants: { ai_monthly: 1000 }, sort: 2 },
  { code: 'team_5', name: '5 additional team members', price: 8, billing: 'recurring', grants: { members: 5 }, sort: 3 },
  { code: 'branch_1', name: 'Additional branch', price: 5, billing: 'recurring', grants: { branches: 1 }, sort: 4 },
  { code: 'voice_pack', name: 'AI voice package', price: 10, billing: 'recurring', grants: { ai_voice: true }, sort: 5 },
  { code: 'marketing_pack', name: 'Marketing campaign package', price: 25, billing: 'one_time', grants: { marketing_credits: 1 }, sort: 6 },
  { code: 'website_build', name: 'Website creation service', price: 150, billing: 'one_time', grants: { website_build: 1 }, sort: 7 },
  { code: 'gps_tracking', name: 'GPS tracking device licence', price: 10, billing: 'recurring', grants: { tracking_devices: 1 }, sort: 8 },
];

const DIVISIONS = [
  ['business_cloud', 'ICEBACK BUSINESS CLOUD', 'Run the whole business in one account', 'CRM, inventory, sales, invoicing, projects, payroll, branches and analytics for every industry.', ['CRM', 'Inventory', 'Invoices', 'Payroll', 'Branches', 'Analytics'], 'live'],
  ['smart_ai', 'ICEBACK SMART AI', 'One multilingual assistant for work and business', 'Business advice, documents, translation, education and coding help in Shona, English, Ndebele, Swahili, French, Portuguese and Spanish.', ['Multilingual chat', 'Voice', 'Translation', 'Document analysis', 'Business assistance'], 'beta'],
  ['track', 'ICEBACK TRACK', 'Consent-based tracking for fleets and assets', 'Track registered vehicles, deliveries, packages and equipment with your own GPS hardware or provider.', ['Live location', 'History', 'Geofences', 'Fleet reports'], 'beta'],
  ['social_boost', 'ICEBACK SOCIAL BOOST', 'Marketing with official platform APIs', 'Plan, schedule and measure genuine campaigns across TikTok, Instagram, Facebook, YouTube and WhatsApp Business.', ['Campaigns', 'Scheduling', 'Reporting'], 'planned'],
  ['hustler_hub', 'ICEBACK HUSTLER HUB', 'Start and grow a small business', 'Idea validation, naming, digital business cards, simple books, invoices and mentorship for hustlers.', ['Business ideas', 'Simple books', 'Invoices', 'Mentorship'], 'live'],
  ['marketplace', 'ICEBACK MARKETPLACE', 'Buy and sell worldwide', 'A real marketplace for physical products, digital products, services, gigs and jobs.', ['Storefronts', 'Orders', 'Reviews', 'Disputes'], 'live'],
  ['digital', 'ICEBACK DIGITAL', 'Websites, apps and custom software', 'Request a website, Android app, online store or custom system and follow the project to delivery.', ['Website builds', 'Android apps', 'Custom software'], 'live'],
  ['pay', 'ICEBACK PAY', 'Payments and reconciliation', 'Subscriptions, marketplace checkout, receipts and verification through supported providers.', ['EcoCash', 'OneMoney', 'Cards', 'Receipts'], 'beta'],
  ['cloud', 'ICEBACK CLOUD', 'Storage and hosting', 'Document storage, file sharing and hosting for business data.', ['Document storage', 'Backups'], 'live'],
  ['creative', 'ICEBACK CREATIVE', 'Ad studio and brand design', 'Posters, ad copy, product catalogues and campaign creatives in the ICEBACK Creative Ad Studio.', ['Posters', 'Ad copy', 'Brand kit'], 'beta'],
  ['jobs', 'ICEBACK JOBS', 'Jobs, gigs and freelance work', 'Employers post real roles, applicants apply with a CV and track every application.', ['Job posts', 'Applications', 'Freelance'], 'live'],
  ['cyber', 'ICEBACK CYBER', 'Account and website security', 'Login activity, two-factor authentication, security alerts and fraud awareness.', ['Login activity', '2FA', 'Security alerts'], 'beta'],
  ['smart_home', 'ICEBACK SMART HOME', 'Connected devices', 'Link compatible lights, cameras, alarms and sensors through authorised integrations.', ['Lights', 'Cameras', 'Sensors'], 'planned'],
  ['logistics', 'ICEBACK LOGISTICS', 'Deliveries and drivers', 'Delivery orders, driver assignment, proof of delivery and customer notifications.', ['Delivery orders', 'Drivers', 'Proof of delivery'], 'live'],
  ['academy', 'ICEBACK ACADEMY', 'Learn business and technology', 'Courses in business management, marketing, finance, coding and AI with progress tracking.', ['Courses', 'Lessons', 'Certificates'], 'planned'],
];

const INTEGRATIONS = [
  { code: 'openai', name: 'ICEBACK SMART AI provider', category: 'ai', env: ['OPENAI_API_KEY'] },
  { code: 'stripe', name: 'Stripe card payments', category: 'payments', env: ['STRIPE_SECRET_KEY'] },
  { code: 'ecocash', name: 'EcoCash mobile money', category: 'payments', env: [] },
  { code: 'onemoney', name: 'OneMoney mobile money', category: 'payments', env: [] },
  { code: 'tracking', name: 'GPS tracking provider', category: 'tracking', env: ['TRACKING_PROVIDER_URL', 'TRACKING_PROVIDER_KEY'] },
  { code: 'tiktok', name: 'TikTok marketing API', category: 'social', env: ['TIKTOK_ACCESS_TOKEN'] },
  { code: 'meta', name: 'Meta (Facebook/Instagram) marketing API', category: 'social', env: ['META_ACCESS_TOKEN'] },
  { code: 'youtube', name: 'YouTube marketing API', category: 'social', env: ['YOUTUBE_ACCESS_TOKEN'] },
  { code: 'whatsapp', name: 'WhatsApp Business API', category: 'social', env: ['WHATSAPP_ACCESS_TOKEN'] },
  { code: 'maps', name: 'Map tiles provider', category: 'tracking', env: ['MAPS_API_KEY'] },
  { code: 'smtp', name: 'Transactional email', category: 'other', env: ['SMTP_URL'] },
];

export async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const p of PLANS) {
      await client.query(
        `INSERT INTO plans (code, name, price_monthly, price_yearly, limits, features, custom_pricing, sort)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (code) DO UPDATE SET
           name = EXCLUDED.name,
           price_monthly = EXCLUDED.price_monthly,
           price_yearly = EXCLUDED.price_yearly,
           limits = EXCLUDED.limits,
           features = EXCLUDED.features,
           custom_pricing = EXCLUDED.custom_pricing,
           sort = EXCLUDED.sort`,
        [p.code, p.name, p.monthly, p.yearly, p.limits, JSON.stringify(p.features), !!p.custom, p.sort]
      );
    }

    for (let i = 0; i < CATEGORIES.length; i += 1) {
      const slug = CATEGORIES[i].toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await client.query(
        `INSERT INTO marketplace_categories (slug, name, sort) VALUES ($1,$2,$3)
         ON CONFLICT (slug) DO NOTHING`,
        [slug, CATEGORIES[i], i]
      );
    }

    for (const p of AD_PACKAGES) {
      await client.query(
        `INSERT INTO ad_packages (code, name, price, duration_days, placements, campaign_limit, description, sort)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (code) DO UPDATE SET
           name = EXCLUDED.name, price = EXCLUDED.price, duration_days = EXCLUDED.duration_days,
           placements = EXCLUDED.placements, campaign_limit = EXCLUDED.campaign_limit,
           description = EXCLUDED.description, sort = EXCLUDED.sort`,
        [p.code, p.name, p.price, p.days, JSON.stringify(p.placements), p.limit, p.description, p.sort]
      );
    }

    for (const a of ADDONS) {
      await client.query(
        `INSERT INTO addons (code, name, description, price, billing, grants, sort)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (code) DO UPDATE SET
           name = EXCLUDED.name, description = EXCLUDED.description, price = EXCLUDED.price,
           billing = EXCLUDED.billing, grants = EXCLUDED.grants, sort = EXCLUDED.sort`,
        [a.code, a.name, a.description, a.price, a.billing, a.grants, a.sort]
      );
    }

    for (let i = 0; i < DIVISIONS.length; i += 1) {
      const [code, name, tagline, description, features, status] = DIVISIONS[i];
      await client.query(
        `INSERT INTO divisions (code, name, tagline, description, features, sort, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (code) DO UPDATE SET
           name = EXCLUDED.name, tagline = EXCLUDED.tagline, description = EXCLUDED.description,
           features = EXCLUDED.features, sort = EXCLUDED.sort, status = EXCLUDED.status`,
        [code, name, tagline, description, JSON.stringify(features), i, status]
      );
    }

    for (const integ of INTEGRATIONS) {
      const configured = integ.env.length > 0 && integ.env.every((key) => !!process.env[key]);
      await client.query(
        `INSERT INTO integration_settings (code, name, category, status, config)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (code) DO UPDATE SET
           name = EXCLUDED.name,
           category = EXCLUDED.category,
           status = CASE
             WHEN integration_settings.status = 'CONNECTED' THEN 'CONNECTED'
             WHEN EXCLUDED.status = 'CONFIGURED' THEN 'CONFIGURED'
             ELSE integration_settings.status END`,
        [integ.code, integ.name, integ.category, configured ? 'CONFIGURED' : 'NOT_CONNECTED', JSON.stringify({ env: integ.env })]
      );
    }

    const defaults = [
      ['commission_percent', 10],
      ['platform_name', 'ICEBACK TECHNOLOGIES'],
      ['default_currency', 'USD'],
      ['support_email', 'support@iceback.tech'],
      ['marketplace_order_prefix', 'IB'],
    ];
    for (const [key, value] of defaults) {
      await client.query(
        'INSERT INTO platform_settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING',
        [key, JSON.stringify(value)]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
