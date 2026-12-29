import { createRemoteJWKSet, jwtVerify } from 'jose';
import answerKeys from '../server/answer-keys.js';

let jwks, issuer;
const err = (res, status, message) => res.status(status).json({ error: message });

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return err(res, 405, 'Method not allowed');
  }
  if (!process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_JWKS_URL) {
    return err(res, 503, 'Assessment service not configured');
  }

  const raw = req.headers.authorization;
  if (typeof raw !== 'string' || !/^Bearer [A-Za-z0-9._-]{1,12000}$/.test(raw)) {
    return err(res, 401, 'Sign in required');
  }

  try {
    issuer ||= new URL(process.env.NEON_AUTH_BASE_URL).origin;
    jwks ||= createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
    const { payload } = await jwtVerify(raw.slice(7), jwks, {
      issuer,
      requiredClaims: ['sub', 'exp', 'iat']
    });
    if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 256) {
      return err(res, 401, 'Invalid identity');
    }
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

  const lessonIndex = body?.lessonIndex;
  const answers = body?.answers;
  if (!Number.isInteger(lessonIndex) || lessonIndex < 0 || lessonIndex >= answerKeys.length) {
    return err(res, 400, 'Invalid lesson index');
  }

  const key = answerKeys[lessonIndex];
  if (!Array.isArray(answers) || answers.length !== key.length || answers.some((a) => !Number.isInteger(a) || a < 0 || a > 10)) {
    return err(res, 400, 'Invalid answers payload');
  }

  let score = 0;
  const results = key.map((item, idx) => {
    const correct = answers[idx] === item.answer;
    if (correct) score++;
    return { correct, explanation: item.why };
  });

  return res.status(200).json({
    lessonIndex,
    score,
    total: key.length,
    passed: score === key.length,
    results
  });
}
