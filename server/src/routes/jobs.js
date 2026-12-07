import express from 'express';
import { q, one, audit, notify } from '../db.js';
import { asyncH, bad, idParam, notFound, forbidden, paging } from '../lib/http.js';
import { cleanFields } from '../lib/resource.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';

const router = express.Router();

const JOB_FIELDS = [
  { name: 'title', required: true, max: 160 },
  { name: 'description', required: true, max: 5000 },
  { name: 'location', max: 120 },
  { name: 'job_type', type: 'enum', enum: ['full_time', 'part_time', 'contract', 'freelance', 'gig', 'internship'], default: 'full_time' },
  { name: 'category', max: 80 },
  { name: 'salary_min', type: 'number', min: 0 },
  { name: 'salary_max', type: 'number', min: 0 },
  { name: 'currency', max: 3 },
  { name: 'status', type: 'enum', enum: ['draft', 'open', 'closed'], default: 'open' },
  { name: 'closes_at', type: 'date' },
];

router.get('/', optionalAuth, asyncH(async (req, res) => {
  const { limit, offset, page } = paging(req, 20, 60);
  const params = [];
  const where = ["j.status = 'open'"];
  if (req.query.q) {
    params.push(`%${String(req.query.q).slice(0, 80)}%`);
    where.push(`(j.title ILIKE $${params.length} OR j.description ILIKE $${params.length})`);
  }
  if (req.query.type) { params.push(req.query.type); where.push(`j.job_type = $${params.length}`); }
  if (req.query.category) { params.push(req.query.category); where.push(`j.category = $${params.length}`); }
  params.push(limit, offset);
  const rows = await q(
    `SELECT j.*, u.username AS employer_username, c.name AS company_name,
            (SELECT count(*)::int FROM job_applications a WHERE a.job_id = j.id) AS applications
       FROM jobs j JOIN users u ON u.id = j.employer_id LEFT JOIN companies c ON c.id = j.company_id
      WHERE ${where.join(' AND ')} ORDER BY j.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  const total = await one(`SELECT count(*)::int AS n FROM jobs j WHERE ${where.join(' AND ')}`, params.slice(0, -2));
  res.json({ items: rows.rows, total: total.n, page, limit });
}));

router.get('/mine', requireAuth, asyncH(async (req, res) => {
  const rows = await q(
    `SELECT j.*, (SELECT count(*)::int FROM job_applications a WHERE a.job_id = j.id) AS applications
       FROM jobs j WHERE j.employer_id = $1 ORDER BY j.created_at DESC`,
    [req.user.id]
  );
  res.json({ items: rows.rows });
}));

router.get('/applications', requireAuth, asyncH(async (req, res) => {
  const rows = await q(
    `SELECT a.*, j.title, j.company_id, j.employer_id FROM job_applications a JOIN jobs j ON j.id = a.job_id
      WHERE a.applicant_id = $1 ORDER BY a.created_at DESC`,
    [req.user.id]
  );
  res.json({ items: rows.rows });
}));

router.get('/:id', optionalAuth, asyncH(async (req, res) => {
  const job = await one(
    `SELECT j.*, u.username AS employer_username, c.name AS company_name, c.description AS company_description
       FROM jobs j JOIN users u ON u.id = j.employer_id LEFT JOIN companies c ON c.id = j.company_id
      WHERE j.id = $1`,
    [idParam(req)]
  );
  if (!job) throw notFound('That job does not exist.');
  let applied = false;
  if (req.user) {
    applied = !!(await one('SELECT 1 FROM job_applications WHERE job_id = $1 AND applicant_id = $2', [job.id, req.user.id]));
  }
  res.json({ item: job, applied });
}));

router.post('/', requireAuth, asyncH(async (req, res) => {
  const values = cleanFields(JOB_FIELDS, req.body);
  if (values.salary_min && values.salary_max && values.salary_max < values.salary_min) {
    throw bad('Maximum salary must be higher than the minimum.');
  }
  const company = await one('SELECT id FROM companies WHERE owner_id = $1 ORDER BY created_at LIMIT 1', [req.user.id]);
  const row = await one(
    `INSERT INTO jobs (employer_id, company_id, title, description, location, job_type, category, salary_min, salary_max, currency, status, closes_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [req.user.id, company?.id || null, values.title, values.description, values.location,
      values.job_type || 'full_time', values.category, values.salary_min, values.salary_max,
      values.currency || 'USD', values.status || 'open', values.closes_at]
  );
  await audit(req.user.id, 'job_create', 'jobs', row.id);
  res.status(201).json({ item: row });
}));

router.patch('/:id', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const job = await one('SELECT * FROM jobs WHERE id = $1', [id]);
  if (!job) throw notFound();
  if (job.employer_id !== req.user.id && req.user.role !== 'admin') throw forbidden();
  const values = cleanFields(JOB_FIELDS, req.body, { partial: true });
  const keys = Object.keys(values);
  if (!keys.length) throw bad('Nothing to update.');
  const row = await one(
    `UPDATE jobs SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1} RETURNING *`,
    [...Object.values(values), id]
  );
  res.json({ item: row });
}));

router.delete('/:id', requireAuth, asyncH(async (req, res) => {
  const row = await one('DELETE FROM jobs WHERE id = $1 AND employer_id = $2 RETURNING id', [idParam(req), req.user.id]);
  if (!row) throw notFound();
  res.json({ ok: true });
}));

router.post('/:id/apply', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const job = await one('SELECT * FROM jobs WHERE id = $1', [id]);
  if (!job) throw notFound();
  if (job.employer_id === req.user.id) throw bad('You cannot apply to your own job.');
  if (job.status !== 'open') throw bad('This job is no longer accepting applications.');
  const existing = await one('SELECT 1 FROM job_applications WHERE job_id = $1 AND applicant_id = $2', [id, req.user.id]);
  if (existing) throw bad('You have already applied to this job.');
  const row = await one(
    `INSERT INTO job_applications (job_id, applicant_id, cover_note, cv_url) VALUES ($1,$2,$3,$4) RETURNING *`,
    [id, req.user.id, String(req.body.cover_note || '').slice(0, 3000),
      req.body.cv_url ? String(req.body.cv_url).slice(0, 500) : null]
  );
  await notify(job.employer_id, 'job', 'New job application', `${req.user.full_name} applied for "${job.title}".`, '/app/jobs');
  await audit(req.user.id, 'job_apply', 'jobs', id);
  res.status(201).json({ item: row });
}));

router.get('/:id/applications', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const job = await one('SELECT * FROM jobs WHERE id = $1', [id]);
  if (!job) throw notFound();
  if (job.employer_id !== req.user.id && req.user.role !== 'admin') throw forbidden();
  const rows = await q(
    `SELECT a.*, u.username, u.full_name, u.email, p.avatar_url, p.bio
       FROM job_applications a JOIN users u ON u.id = a.applicant_id
       LEFT JOIN profiles p ON p.user_id = u.id
      WHERE a.job_id = $1 ORDER BY a.created_at DESC`,
    [id]
  );
  res.json({ items: rows.rows, job });
}));

router.patch('/applications/:id', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const status = ['submitted', 'shortlisted', 'rejected', 'hired'].includes(req.body.status) ? req.body.status : null;
  if (!status) throw bad('Choose a valid application status.');
  const application = await one('SELECT * FROM job_applications WHERE id = $1', [id]);
  if (!application) throw notFound();
  const job = await one('SELECT * FROM jobs WHERE id = $1', [application.job_id]);
  if (job.employer_id !== req.user.id && req.user.role !== 'admin') throw forbidden();
  const row = await one('UPDATE job_applications SET status = $1 WHERE id = $2 RETURNING *', [status, id]);
  await notify(application.applicant_id, 'job', 'Application update',
    `Your application for "${job.title}" is now ${status}.`, '/app/jobs');
  res.json({ item: row });
}));

export default router;
