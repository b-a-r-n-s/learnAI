import { Pool } from 'pg';
import { createRemoteJWKSet, jwtVerify } from 'jose';

let pool, jwks, issuer;
const err = (res, status, message) => res.status(status).json({ error: message });

function validTimeZone(tz) {
  if (typeof tz !== 'string' || !tz || tz.length > 64) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (!['GET', 'PATCH'].includes(req.method)) {
    res.setHeader('Allow', 'GET, PATCH');
    return err(res, 405, 'Method not allowed');
  }
  if (!process.env.DATABASE_URL || !process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_JWKS_URL) {
    return err(res, 503, 'Profile service not configured');
  }

  const raw = req.headers.authorization;
  if (typeof raw !== 'string' || !/^Bearer [A-Za-z0-9._-]{1,12000}$/.test(raw)) {
    return err(res, 401, 'Sign in required');
  }

  let sub, jwtName;
  try {
    issuer ||= new URL(process.env.NEON_AUTH_BASE_URL).origin;
    jwks ||= createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
    const { payload } = await jwtVerify(raw.slice(7), jwks, {
      issuer,
      requiredClaims: ['sub', 'exp', 'iat']
    });
    sub = payload.sub;
    jwtName = typeof payload.name === 'string' ? payload.name.trim().slice(0, 80) : null;
    if (typeof sub !== 'string' || !sub || sub.length > 256) return err(res, 401, 'Invalid identity');
  } catch {
    return err(res, 401, 'Session expired or invalid');
  }

  let patch = null;
  if (req.method === 'PATCH') {
    if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) {
      return err(res, 415, 'JSON required');
    }
    let body;
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    } catch {
      return err(res, 400, 'Invalid JSON');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return err(res, 400, 'Invalid profile payload');
    }
    patch = {};
    if (Object.hasOwn(body, 'displayName')) {
      if (typeof body.displayName !== 'string' || body.displayName.trim().length > 80) {
        return err(res, 400, 'Invalid displayName');
      }
      patch.displayName = body.displayName.trim();
    }
    if (Object.hasOwn(body, 'timeZone')) {
      if (!validTimeZone(body.timeZone)) return err(res, 400, 'Invalid timeZone');
      patch.timeZone = body.timeZone;
    }
    if (Object.hasOwn(body, 'dailyGoalMinutes')) {
      const g = body.dailyGoalMinutes;
      if (g !== null && (!Number.isInteger(g) || g < 5 || g > 480)) {
        return err(res, 400, 'dailyGoalMinutes must be between 5 and 480');
      }
      patch.dailyGoalMinutes = g;
    }
  }

  let client;
  try {
    pool ||= new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 2,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 10000
    });
    client = await pool.connect();
    await client.query('BEGIN');

    // Look up or return fallback when normalized grants (004_runtime_grants.sql) are not yet applied
    const existing = await client.query(
      'SELECT id, display_name, time_zone, daily_goal_minutes, created_at, updated_at FROM learnai.learners WHERE auth_issuer=$1 AND auth_subject=$2',
      [issuer, sub]
    );

    if (req.method === 'GET') {
      await client.query('COMMIT');
      if (!existing.rows.length) {
        return res.status(200).json({
          provisioned: false,
          displayName: jwtName,
          timeZone: 'UTC',
          dailyGoalMinutes: 20
        });
      }
      const row = existing.rows[0];
      return res.status(200).json({
        provisioned: true,
        displayName: row.display_name,
        timeZone: row.time_zone,
        dailyGoalMinutes: row.daily_goal_minutes,
        updatedAt: row.updated_at
      });
    }

    if (!existing.rows.length) {
      await client.query('ROLLBACK');
      return err(res, 404, 'Learner profile not provisioned yet');
    }

    const row = existing.rows[0];
    await client.query("SELECT set_config('learnai.learner_id', $1, true)", [row.id]);
    const updated = await client.query(
      `UPDATE learnai.learners
       SET display_name = COALESCE($1, display_name),
           time_zone = COALESCE($2, time_zone),
           daily_goal_minutes = CASE WHEN $3::boolean THEN $4 ELSE daily_goal_minutes END,
           updated_at = now()
       WHERE id = $5
       RETURNING display_name, time_zone, daily_goal_minutes, updated_at`,
      [
        Object.hasOwn(patch, 'displayName') ? patch.displayName : null,
        Object.hasOwn(patch, 'timeZone') ? patch.timeZone : null,
        Object.hasOwn(patch, 'dailyGoalMinutes'),
        Object.hasOwn(patch, 'dailyGoalMinutes') ? patch.dailyGoalMinutes : null,
        row.id
      ]
    );
    await client.query('COMMIT');
    const out = updated.rows[0];
    return res.status(200).json({
      provisioned: true,
      displayName: out.display_name,
      timeZone: out.time_zone,
      dailyGoalMinutes: out.daily_goal_minutes,
      updatedAt: out.updated_at
    });
  } catch {
    if (client) try { await client.query('ROLLBACK'); } catch {}
    return err(res, 503, 'Profile storage temporarily unavailable');
  } finally {
    if (client) client.release();
  }
}
