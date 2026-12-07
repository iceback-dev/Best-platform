import express from 'express';
import crypto from 'node:crypto';
import { q, one, audit, notify } from '../db.js';
import { asyncH, bad, idParam, notFound } from '../lib/http.js';
import { cleanFields } from '../lib/resource.js';

const router = express.Router();

router.get('/status', asyncH(async (_req, res) => {
  const integration = await one("SELECT status, updated_at FROM integration_settings WHERE code = 'tracking'");
  const maps = await one("SELECT status FROM integration_settings WHERE code = 'maps'");
  res.json({
    provider_status: integration?.status || 'NOT_CONNECTED',
    maps_status: maps?.status || 'NOT_CONNECTED',
    note: 'Devices report positions through their own authorised hardware or app using the device token. No positions are simulated.',
  });
}));

router.get('/devices', asyncH(async (req, res) => {
  const rows = await q(
    `SELECT d.*, (SELECT count(*)::int FROM location_records r WHERE r.device_id = d.id) AS location_count
       FROM tracking_devices d WHERE d.company_id = $1 ORDER BY d.created_at DESC`,
    [req.company.id]
  );
  res.json({ items: rows.rows });
}));

router.post('/devices', asyncH(async (req, res) => {
  if (req.body.consent !== true) {
    throw bad('Tracking requires the device owner\'s consent. Confirm consent before registering a device.');
  }
  const values = cleanFields([
    { name: 'label', required: true, max: 120 },
    { name: 'kind', type: 'enum', enum: ['phone', 'vehicle', 'asset', 'package'], default: 'phone' },
    { name: 'identifier', max: 120 },
  ], req.body);
  const token = crypto.randomBytes(24).toString('hex');
  const row = await one(
    `INSERT INTO tracking_devices (company_id, label, kind, identifier, device_token, consent_at, status)
     VALUES ($1,$2,$3,$4,$5, now(), 'registered') RETURNING *`,
    [req.company.id, values.label, values.kind || 'phone', values.identifier, token]
  );
  await audit(req.user.id, 'device_register', 'tracking_devices', row.id, { kind: row.kind });
  res.status(201).json({ item: row });
}));

router.patch('/devices/:id', asyncH(async (req, res) => {
  const id = idParam(req);
  const values = cleanFields([
    { name: 'label', max: 120 },
    { name: 'identifier', max: 120 },
    { name: 'status', type: 'enum', enum: ['registered', 'active', 'inactive'] },
  ], req.body, { partial: true });
  const keys = Object.keys(values);
  if (!keys.length) throw bad('Nothing to update.');
  const row = await one(
    `UPDATE tracking_devices SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')}
      WHERE id = $${keys.length + 1} AND company_id = $${keys.length + 2} RETURNING *`,
    [...Object.values(values), id, req.company.id]
  );
  if (!row) throw notFound();
  res.json({ item: row });
}));

router.delete('/devices/:id', asyncH(async (req, res) => {
  const row = await one('DELETE FROM tracking_devices WHERE id = $1 AND company_id = $2 RETURNING id', [idParam(req), req.company.id]);
  if (!row) throw notFound();
  res.json({ ok: true });
}));

router.get('/devices/:id/locations', asyncH(async (req, res) => {
  const device = await one('SELECT * FROM tracking_devices WHERE id = $1 AND company_id = $2', [idParam(req), req.company.id]);
  if (!device) throw notFound();
  const rows = await q(
    `SELECT * FROM location_records WHERE device_id = $1 ORDER BY recorded_at DESC LIMIT 200`,
    [device.id]
  );
  res.json({ device, items: rows.rows });
}));

router.post('/devices/:id/share', asyncH(async (req, res) => {
  const device = await one('SELECT * FROM tracking_devices WHERE id = $1 AND company_id = $2', [idParam(req), req.company.id]);
  if (!device) throw notFound();
  const hours = Math.min(Math.max(Number(req.body.hours) || 24, 1), 168);
  const token = crypto.randomBytes(20).toString('hex');
  const share = await one(
    `INSERT INTO location_shares (device_id, token, expires_at) VALUES ($1,$2, now() + ($3 || ' hours')::interval) RETURNING *`,
    [device.id, token, String(hours)]
  );
  await audit(req.user.id, 'device_share', 'tracking_devices', device.id, { hours });
  res.status(201).json({ item: share, path: `/track/share/${token}` });
}));

/* Geofences ---------------------------------------------------------- */

router.get('/geofences', asyncH(async (req, res) => {
  const rows = await q('SELECT * FROM geofences WHERE company_id = $1 ORDER BY created_at DESC', [req.company.id]);
  res.json({ items: rows.rows });
}));

router.post('/geofences', asyncH(async (req, res) => {
  const values = cleanFields([
    { name: 'name', required: true, max: 120 },
    { name: 'lat', type: 'number', required: true, min: -90, max: 90 },
    { name: 'lng', type: 'number', required: true, min: -180, max: 180 },
    { name: 'radius_m', type: 'int', min: 20, max: 100000, default: 200 },
  ], req.body);
  const row = await one(
    `INSERT INTO geofences (company_id, name, lat, lng, radius_m) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [req.company.id, values.name, values.lat, values.lng, values.radius_m || 200]
  );
  res.status(201).json({ item: row });
}));

router.delete('/geofences/:id', asyncH(async (req, res) => {
  const row = await one('DELETE FROM geofences WHERE id = $1 AND company_id = $2 RETURNING id', [idParam(req), req.company.id]);
  if (!row) throw notFound();
  res.json({ ok: true });
}));

/* Public routers ----------------------------------------------------- */

export const publicRouter = express.Router();

publicRouter.post('/:token', asyncH(async (req, res) => {
  const device = await one(
    "SELECT * FROM tracking_devices WHERE device_token = $1 AND status <> 'inactive'",
    [String(req.params.token)]
  );
  if (!device) throw notFound('Unknown device token.');
  const lat = Number(req.body.lat);
  const lng = Number(req.body.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw bad('lat must be between -90 and 90.');
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw bad('lng must be between -180 and 180.');
  const speed = req.body.speed === undefined ? null : Number(req.body.speed);
  await q('INSERT INTO location_records (device_id, lat, lng, speed) VALUES ($1,$2,$3,$4)', [device.id, lat, lng, speed]);
  await q("UPDATE tracking_devices SET last_lat = $1, last_lng = $2, last_seen = now(), status = 'active' WHERE id = $3", [lat, lng, device.id]);
  res.json({ ok: true, received_at: new Date().toISOString() });
}));

export const shareRouter = express.Router();

shareRouter.get('/:token', asyncH(async (req, res) => {
  const share = await one(
    `SELECT s.*, d.label, d.kind, d.last_lat, d.last_lng, d.last_seen, d.status
       FROM location_shares s JOIN tracking_devices d ON d.id = s.device_id
      WHERE s.token = $1 AND s.expires_at > now()`,
    [String(req.params.token)]
  );
  if (!share) throw notFound('This tracking link has expired or does not exist.');
  res.json({ share });
}));

export default router;
