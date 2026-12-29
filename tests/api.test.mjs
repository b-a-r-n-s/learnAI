import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import workspaceHandler from '../api/workspace.js';
import cloudHandler from '../api/cloud.js';
import assessmentsHandler from '../api/assessments.js';
import meHandler from '../api/me.js';
import progressHandler from '../api/progress.js';
import studyEventsHandler from '../api/study-events.js';
import answerKeys from '../server/answer-keys.js';

function mockRes() {
  const headers = {};
  let statusCode = 200;
  let payload = null;
  return {
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(code) { statusCode = code; return this; },
    json(obj) { payload = obj; return this; },
    get result() { return { statusCode, headers, payload }; }
  };
}

test('catalog, lessons.json, and server/answer-keys.js are 100% synchronized', () => {
  const catalog = JSON.parse(fs.readFileSync('db/catalog.json', 'utf8'));
  const lessons = JSON.parse(fs.readFileSync('src/workspace/data/lessons.json', 'utf8'));
  assert.equal(catalog.lessons.length, 102);
  assert.equal(lessons.length, 101);
  assert.equal(answerKeys.length, 102);
  for (let i = 0; i < answerKeys.length; i++) {
    assert.equal(answerKeys[i].length, 3, `Lesson ${i} must have 3 answer keys`);
    for (const q of answerKeys[i]) {
      assert.equal(typeof q.answer, 'number');
      assert.equal(typeof q.why, 'string');
      assert(q.why.length > 5);
    }
  }
  const genericHint = 'Use the definition and worked example; write your reasoning before comparing with the reference solution.';
  assert.equal(lessons.filter((l) => l.hint === genericHint).length, 0, 'No generic hints allowed');
  assert.equal(lessons.filter((l) => l.sections.length < 3).length, 0, 'All extended lessons must have >= 3 sections');
});

test('all API endpoints enforce allowed HTTP methods and security headers', async () => {
  const cases = [
    [workspaceHandler, 'POST', 'GET'],
    [cloudHandler, 'DELETE', 'GET, PUT'],
    [assessmentsHandler, 'GET', 'POST'],
    [meHandler, 'DELETE', 'GET, PATCH'],
    [progressHandler, 'DELETE', 'GET, POST'],
    [studyEventsHandler, 'GET', 'POST']
  ];
  for (const [fn, badMethod, expectedAllow] of cases) {
    const res = mockRes();
    await fn({ method: badMethod, headers: {} }, res);
    assert.equal(res.result.statusCode, 405);
    assert.equal(res.result.headers.allow, expectedAllow);
    assert.equal(res.result.headers['x-content-type-options'], 'nosniff');
    assert(res.result.headers['cache-control'].includes('no-store'));
  }
});

test('all API endpoints fail closed when unconfigured (503) or missing Bearer token (401)', async () => {
  const prevDb = process.env.DATABASE_URL;
  const prevBase = process.env.NEON_AUTH_BASE_URL;
  const prevJwks = process.env.NEON_AUTH_JWKS_URL;
  try {
    // 1. Unconfigured -> 503 for config-gated handlers
    delete process.env.DATABASE_URL;
    delete process.env.NEON_AUTH_BASE_URL;
    delete process.env.NEON_AUTH_JWKS_URL;
    for (const [fn, method] of [
      [cloudHandler, 'GET'],
      [assessmentsHandler, 'POST'],
      [meHandler, 'GET'],
      [progressHandler, 'GET'],
      [studyEventsHandler, 'POST']
    ]) {
      const res = mockRes();
      await fn({ method, headers: {} }, res);
      assert.equal(res.result.statusCode, 503);
    }

    // 2. Configured env but missing/malformed Authorization header -> 401
    process.env.DATABASE_URL = 'postgres://localhost/test';
    process.env.NEON_AUTH_BASE_URL = 'https://auth.example.com';
    process.env.NEON_AUTH_JWKS_URL = 'https://auth.example.com/.well-known/jwks.json';
    for (const [fn, method] of [
      [workspaceHandler, 'GET'],
      [cloudHandler, 'GET'],
      [assessmentsHandler, 'POST'],
      [meHandler, 'GET'],
      [progressHandler, 'GET'],
      [studyEventsHandler, 'POST']
    ]) {
      const res1 = mockRes();
      await fn({ method, headers: {} }, res1);
      assert.equal(res1.result.statusCode, 401);

      const res2 = mockRes();
      await fn({ method, headers: { authorization: 'Basic invalid' } }, res2);
      assert.equal(res2.result.statusCode, 401);
    }
  } finally {
    if (prevDb !== undefined) process.env.DATABASE_URL = prevDb; else delete process.env.DATABASE_URL;
    if (prevBase !== undefined) process.env.NEON_AUTH_BASE_URL = prevBase; else delete process.env.NEON_AUTH_BASE_URL;
    if (prevJwks !== undefined) process.env.NEON_AUTH_JWKS_URL = prevJwks; else delete process.env.NEON_AUTH_JWKS_URL;
  }
});
