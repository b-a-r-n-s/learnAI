import { brotliCompressSync, gzipSync, constants as zc } from 'node:zlib';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import workspace from '../server/workspace.js';

let jwks, issuer, jsonBuf, brBuf, gzBuf;
function getCompressed(acceptEncoding) {
  if (!jsonBuf) jsonBuf = Buffer.from(JSON.stringify(workspace), 'utf8');
  const ae = typeof acceptEncoding === 'string' ? acceptEncoding.toLowerCase() : '';
  if (ae.includes('br')) {
    if (!brBuf) brBuf = brotliCompressSync(jsonBuf, { params: { [zc.BROTLI_PARAM_QUALITY]: 5 } });
    return { encoding: 'br', body: brBuf };
  }
  if (ae.includes('gzip')) {
    if (!gzBuf) gzBuf = gzipSync(jsonBuf, { level: 6 });
    return { encoding: 'gzip', body: gzBuf };
  }
  return { encoding: null, body: jsonBuf };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Vary', 'Accept-Encoding');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const raw = req.headers.authorization;
  if (typeof raw !== 'string' || !/^Bearer [A-Za-z0-9._-]{1,12000}$/.test(raw)) {
    return res.status(401).json({ error: 'Sign in required' });
  }
  if (!process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_JWKS_URL) {
    return res.status(503).json({ error: 'Account service unavailable' });
  }
  try {
    issuer ||= new URL(process.env.NEON_AUTH_BASE_URL).origin;
    jwks ||= createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
    const { payload } = await jwtVerify(raw.slice(7), jwks, { issuer, requiredClaims: ['sub', 'iat', 'exp'] });
    if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 256) throw Error('Identity');
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid' });
  }
  if (typeof res.end === 'function') {
    const { encoding, body } = getCompressed(req.headers['accept-encoding']);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (encoding) res.setHeader('Content-Encoding', encoding);
    res.setHeader('Content-Length', String(body.length));
    res.status(200);
    return res.end(body);
  }
  return res.status(200).json(workspace);
}

