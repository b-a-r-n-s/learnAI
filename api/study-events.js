import { Pool } from 'pg';
import { createRemoteJWKSet, jwtVerify } from 'jose';

let pool, jwks, issuer;
const err = (res, status, message) => res.status(status).json({ error: message });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VALID_LESSON_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/i;
const MAX_PAST_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FUTURE_MS = 5 * 60 * 1000;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return err(res, 405, 'Method not allowed');
  }
  if (!process.env.DATABASE_URL || !process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_JWKS_URL) {
    return err(res, 503, 'Study telemetry service not configured');
  }

  const raw = req.headers.authorization;
  if (typeof raw !== 'string' || !/^Bearer [A-Za-z0-9._-]{1,12000}$/.test(raw)) {
    return err(res, 401, 'Sign in required');
  }

  let sub;
  try {
    issuer ||= new URL(process.env.NEON_AUTH_BASE_URL).origin;
    jwks ||= createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
    const { payload } = await jwtVerify(raw.slice(7), jwks, {
      issuer,
      requiredClaims: ['sub', 'exp', 'iat']
    });
    sub = payload.sub;
    if (typeof sub !== 'string' || !sub || sub.length > 256) return err(res, 401, 'Invalid identity');
  } catch {
    return err(res, 401, 'Session expired or invalid');
  }

  if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) {
    return err(res, 415, 'JSON required');
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return err(res, 400, 'Invalid JSON');
  }

  const { eventId, lessonId, activeSeconds, occurredAt } = body || {};
  if (typeof eventId !== 'string' || !UUID_RE.test(eventId)) {
    return err(res, 400, 'Invalid eventId UUID');
  }
  if (typeof lessonId !== 'string' || !VALID_LESSON_RE.test(lessonId)) {
    return err(res, 400, 'Invalid lessonId');
  }
  if (!Number.isInteger(activeSeconds) || activeSeconds < 1 || activeSeconds > 60) {
    return err(res, 400, 'activeSeconds must be an integer between 1 and 60');
  }
  const ts = typeof occurredAt === 'string' ? Date.parse(occurredAt) : NaN;
  const now = Date.now();
  if (!Number.isFinite(ts) || ts < now - MAX_PAST_MS || ts > now + MAX_FUTURE_MS) {
    return err(res, 400, 'occurredAt timestamp out of allowed window');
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

    const learnerQ = await client.query(
      'SELECT id FROM learnai.learners WHERE auth_issuer=$1 AND auth_subject=$2',
      [issuer, sub]
    );
    if (!learnerQ.rows.length) {
      await client.query('ROLLBACK');
      return err(res, 404, 'Learner profile not provisioned yet');
    }

    const learnerId = learnerQ.rows[0].id;
    await client.query("SELECT set_config('learnai.learner_id', $1, true)", [learnerId]);

    const q = await client.query(
      `INSERT INTO learnai.study_events(learner_id, event_id, lesson_id, active_seconds, occurred_at)
       VALUES($1, $2::uuid, $3, $4, $5::timestamptz)
       ON CONFLICT (learner_id, event_id) DO NOTHING
       RETURNING event_id`,
      [learnerId, eventId, lessonId, activeSeconds, new Date(ts).toISOString()]
    );
    await client.query('COMMIT');

    return res.status(200).json({
      accepted: true,
      deduplicated: q.rows.length === 0,
      eventId
    });
  } catch {
    if (client) try { await client.query('ROLLBACK'); } catch {}
    return err(res, 503, 'Study telemetry storage temporarily unavailable');
  } finally {
    if (client) client.release();
  }
}
