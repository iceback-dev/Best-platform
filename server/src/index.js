import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { pool } from './db.js';
import { errorMiddleware } from './lib/http.js';
import { optionalAuth, requireAuth, requireAdmin, requireCompany } from './lib/auth.js';

import authRoutes from './routes/auth.js';
import businessRoutes from './routes/business.js';
import socialRoutes from './routes/social.js';
import marketplaceRoutes from './routes/marketplace.js';
import adsRoutes from './routes/ads.js';
import billingRoutes, { stripeWebhook } from './routes/billing.js';
import aiRoutes from './routes/ai.js';
import adminRoutes from './routes/admin.js';
import jobsRoutes from './routes/jobs.js';
import supportRoutes from './routes/support.js';
import trackingRoutes, { publicRouter as trackingIngest, shareRouter as trackingShare } from './routes/tracking.js';
import fileRoutes from './routes/files.js';
import publicRoutes from './routes/public.js';

if (!process.env.SESSION_SECRET) {
  console.error('[api] SESSION_SECRET is required. Set it in the app environment before starting.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');

app.post('/api/billing/webhook/stripe', express.raw({ type: '*/*' }), stripeWebhook);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const UPLOAD_DIR = process.env.UPLOAD_DIR || '/data/uploads';
const publicDir = path.join(UPLOAD_DIR, 'public');
fs.mkdirSync(publicDir, { recursive: true });
app.use('/uploads', express.static(publicDir, { maxAge: '7d', fallthrough: true }));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, time: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ ok: false, error: err.message });
  }
});

app.use(optionalAuth);

app.use('/api/auth', authRoutes);
app.use('/api/business', requireAuth, requireCompany, businessRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/marketplace', marketplaceRoutes);
app.use('/api/ads', adsRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/ai', requireAuth, aiRoutes);
app.use('/api/admin', requireAuth, requireAdmin, adminRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/support', requireAuth, supportRoutes);
app.use('/api/tracking/ingest', trackingIngest);
app.use('/api/tracking/share', trackingShare);
app.use('/api/tracking', requireAuth, requireCompany, trackingRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', requireAuth, fileRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Unknown API route.' } });
});

app.use(errorMiddleware);

const port = Number(process.env.PORT || 4000);
app.listen(port, '0.0.0.0', () => {
  console.log(`[api] ICEBACK API listening on 0.0.0.0:${port}`);
});
