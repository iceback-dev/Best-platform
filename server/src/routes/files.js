import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { q, one } from '../db.js';
import { asyncH, bad, idParam, notFound, forbidden, paymentRequired } from '../lib/http.js';
import { planFor } from '../lib/entitlements.js';

const router = express.Router();
const ROOT = process.env.UPLOAD_DIR || '/data/uploads';
const PUBLIC_DIR = path.join(ROOT, 'public');
const PRIVATE_DIR = path.join(ROOT, 'private');

for (const dir of [PUBLIC_DIR, PRIVATE_DIR]) fs.mkdirSync(dir, { recursive: true });

const ALLOWED = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml',
  'application/pdf', 'text/plain', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'audio/webm', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'video/mp4',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) return cb(new Error('That file type is not allowed.'));
    cb(null, true);
  },
});

router.post('/uploads', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) return next(bad(err.message || 'Upload failed.'));
    next();
  });
}, asyncH(async (req, res) => {
  if (!req.file) throw bad('Choose a file to upload.');
  const visibility = req.body.visibility === 'private' ? 'private' : 'public';
  const company = await one(
    `SELECT c.id FROM companies c JOIN company_members m ON m.company_id = c.id
      WHERE m.user_id = $1 ORDER BY c.created_at LIMIT 1`,
    [req.user.id]
  );
  if (company) {
    const plan = await planFor(company.id);
    const used = await one('SELECT COALESCE(sum(size),0)::bigint AS bytes FROM files f JOIN company_members m ON m.user_id = f.owner_id WHERE m.company_id = $1', [company.id]);
    const maxBytes = Number(plan.limits?.storage_mb || 100) * 1024 * 1024;
    if (Number(used.bytes) + req.file.size > maxBytes) {
      throw paymentRequired(
        `Your ${plan.name} plan includes ${plan.limits?.storage_mb} MB of storage. Remove files or add more storage.`,
        { key: 'storage_mb', limit: plan.limits?.storage_mb }
      );
    }
  }
  const ext = path.extname(req.file.originalname).slice(0, 10).replace(/[^a-zA-Z0-9.]/g, '');
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const dir = visibility === 'public' ? PUBLIC_DIR : PRIVATE_DIR;
  await fs.promises.writeFile(path.join(dir, name), req.file.buffer);
  const row = await one(
    `INSERT INTO files (owner_id, original_name, mime, size, storage_path, visibility)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.user.id, req.file.originalname.slice(0, 200), req.file.mimetype, req.file.size,
      `${visibility}/${name}`, visibility]
  );
  res.status(201).json({
    item: {
      id: row.id, url: visibility === 'public' ? `/uploads/${name}` : `/api/files/${row.id}`,
      name: row.original_name, mime: row.mime, size: row.size, visibility,
    },
  });
}));

router.get('/files/:id', asyncH(async (req, res) => {
  const file = await one('SELECT * FROM files WHERE id = $1', [idParam(req)]);
  if (!file) throw notFound();
  if (file.visibility === 'private' && file.owner_id !== req.user.id && req.user.role !== 'admin') {
    throw forbidden('This file is private.');
  }
  const full = path.join(ROOT, file.storage_path);
  if (!fs.existsSync(full)) throw notFound('File is no longer available.');
  res.setHeader('Content-Type', file.mime);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.original_name)}"`);
  res.setHeader('Cache-Control', 'private, max-age=300');
  fs.createReadStream(full).pipe(res);
}));

router.get('/files', asyncH(async (req, res) => {
  const rows = await q('SELECT id, original_name, mime, size, visibility, created_at FROM files WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 100', [req.user.id]);
  res.json({ items: rows.rows });
}));

router.delete('/files/:id', asyncH(async (req, res) => {
  const file = await one('DELETE FROM files WHERE id = $1 AND owner_id = $2 RETURNING *', [idParam(req), req.user.id]);
  if (!file) throw notFound();
  const full = path.join(ROOT, file.storage_path);
  if (fs.existsSync(full)) await fs.promises.unlink(full).catch(() => {});
  res.json({ ok: true });
}));

export default router;
