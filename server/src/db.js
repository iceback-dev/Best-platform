import pg from 'pg';

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
});

pool.on('error', (err) => {
  console.error('Unexpected database error', err.message);
});

export function q(text, params) {
  return pool.query(text, params);
}

export async function one(text, params) {
  const { rows } = await pool.query(text, params);
  return rows[0] || null;
}

export async function many(text, params) {
  const { rows } = await pool.query(text, params);
  return rows;
}

export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function audit(actorId, action, entity, entityId, meta = {}) {
  await pool.query(
    'INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta) VALUES ($1,$2,$3,$4,$5)',
    [actorId || null, action, entity, entityId ? String(entityId) : null, meta]
  );
}

export async function notify(userId, type, title, body, link) {
  await pool.query(
    'INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1,$2,$3,$4,$5)',
    [userId, type, title, body || null, link || null]
  );
}
