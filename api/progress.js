import { Pool } from 'pg';
import { createRemoteJWKSet, jwtVerify } from 'jose';

let pool, jwks, issuer;
const err = (res, status, message) => res.status(status).json({ error: message });
const VALID_LESSON_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/i;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return err(res, 405, 'Method not allowed');
  }
  if (!process.env.DATABASE_URL || !process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_JWKS_URL) {
    return err(res, 503, 'Progress service not configured');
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

  let input = null;
  if (req.method === 'POST') {
    if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) {
      return err(res, 415, 'JSON required');
    }
    try {
      input = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    } catch {
      return err(res, 400, 'Invalid JSON');
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return err(res, 400, 'Invalid request body');
    }
    if (!['read', 'note', 'resume'].includes(input.action)) {
      return err(res, 400, 'Unsupported action');
    }
    if (typeof input.lessonId !== 'string' || !VALID_LESSON_RE.test(input.lessonId)) {
      return err(res, 400, 'Invalid lessonId');
    }
    if (input.action === 'note') {
      if (typeof input.body !== 'string' || input.body.length > 12000) {
        return err(res, 400, 'Note body must be a string up to 12000 chars');
      }
      if (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0) {
        return err(res, 400, 'Invalid expectedRevision');
      }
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

    const learnerQ = await client.query(
      'SELECT id FROM learnai.learners WHERE auth_issuer=$1 AND auth_subject=$2',
      [issuer, sub]
    );
    if (!learnerQ.rows.length) {
      await client.query('COMMIT');
      if (req.method === 'GET') {
        return res.status(200).json({ provisioned: false, progress: [], notes: [], resumeLessonId: null });
      }
      return err(res, 404, 'Learner profile not provisioned yet');
    }

    const learnerId = learnerQ.rows[0].id;
    await client.query("SELECT set_config('learnai.learner_id', $1, true)", [learnerId]);

    if (req.method === 'GET') {
      const [progQ, notesQ, resumeQ] = await Promise.all([
        client.query('SELECT lesson_id, read_at, passed_at, legacy_read, legacy_passed, updated_at FROM learnai.lesson_progress WHERE learner_id=$1', [learnerId]),
        client.query('SELECT lesson_id, revision, updated_at FROM learnai.lesson_notes WHERE learner_id=$1', [learnerId]),
        client.query('SELECT lesson_id, updated_at FROM learnai.learner_resume WHERE learner_id=$1', [learnerId])
      ]);
      await client.query('COMMIT');
      return res.status(200).json({
        provisioned: true,
        progress: progQ.rows,
        notes: notesQ.rows,
        resumeLessonId: resumeQ.rows.length ? resumeQ.rows[0].lesson_id : null
      });
    }

    if (input.action === 'read') {
      const q = await client.query(
        `INSERT INTO learnai.lesson_progress(learner_id, lesson_id, read_at)
         VALUES($1, $2, now())
         ON CONFLICT (learner_id, lesson_id)
         DO UPDATE SET read_at = COALESCE(learnai.lesson_progress.read_at, now()), updated_at = now()
         RETURNING lesson_id, read_at, passed_at`,
        [learnerId, input.lessonId]
      );
      await client.query('COMMIT');
      return res.status(200).json(q.rows[0]);
    }

    if (input.action === 'resume') {
      const q = await client.query(
        `INSERT INTO learnai.learner_resume(learner_id, lesson_id)
         VALUES($1, $2)
         ON CONFLICT (learner_id)
         DO UPDATE SET lesson_id = EXCLUDED.lesson_id, updated_at = now()
         RETURNING lesson_id, updated_at`,
        [learnerId, input.lessonId]
      );
      await client.query('COMMIT');
      return res.status(200).json(q.rows[0]);
    }

    // Optimistic concurrency note save (never silently overwrite newer revision)
    let noteQ;
    if (input.expectedRevision === 0) {
      noteQ = await client.query(
        `INSERT INTO learnai.lesson_notes(learner_id, lesson_id, body, revision)
         VALUES($1, $2, $3, 1)
         ON CONFLICT (learner_id, lesson_id) DO NOTHING
         RETURNING lesson_id, revision, updated_at`,
        [learnerId, input.lessonId, input.body]
      );
    } else {
      noteQ = await client.query(
        `UPDATE learnai.lesson_notes
         SET body = $3, revision = revision + 1, updated_at = now()
         WHERE learner_id = $1 AND lesson_id = $2 AND revision = $4
         RETURNING lesson_id, revision, updated_at`,
        [learnerId, input.lessonId, input.body, input.expectedRevision]
      );
    }
    await client.query('COMMIT');
    if (!noteQ.rows.length) {
      return err(res, 409, 'Newer note revision exists. Refresh before saving.');
    }
    return res.status(200).json(noteQ.rows[0]);
  } catch {
    if (client) try { await client.query('ROLLBACK'); } catch {}
    return err(res, 503, 'Progress storage temporarily unavailable');
  } finally {
    if (client) client.release();
  }
}
