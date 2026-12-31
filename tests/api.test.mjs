import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

import workspaceHandler from '../api/workspace.js';
import cloudHandler from '../api/cloud.js';
import assessmentsHandler from '../api/assessments.js';
import meHandler from '../api/me.js';
import progressHandler from '../api/progress.js';
import studyEventsHandler from '../api/study-events.js';
import tutorHandler, { validateTutorPayload, buildSystemPrompt, checkRateLimit } from '../api/tutor.js';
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

  const structure = JSON.parse(fs.readFileSync('src/workspace/data/structure.json', 'utf8'));
  assert.equal((structure.divisionDescriptions || []).length, 5, 'All 5 divisions must have framing descriptions');
  for (const desc of structure.divisionDescriptions) {
    assert(typeof desc === 'string' && desc.length >= 80, 'Division description too short');
  }
  for (const course of structure.programmeCourses) {
    assert(typeof course.summary === 'string' && course.summary.length >= 60, `Course ${course.id} summary too short`);
  }
  for (let idx = 0; idx < lessons.length; idx++) {
    const l = lessons[idx];
    assert(typeof l.intro === 'string' && l.intro.length >= 120, `Lesson ${idx} intro too short`);
    assert(Array.isArray(l.outcomes) && l.outcomes.length === 3, `Lesson ${idx} must have 3 learning outcomes`);
    assert(typeof l.takeaway === 'string' && l.takeaway.length >= 80, `Lesson ${idx} takeaway too short`);
    assert(Array.isArray(l.pitfalls) && l.pitfalls.length >= 3, `Lesson ${idx} must have >= 3 pitfalls`);
    for (const [sIdx, sec] of l.sections.entries()) {
      assert(sec[0] !== 'Core concept' && sec[0] !== 'Worked example', `Lesson ${idx} sec ${sIdx} has generic heading`);
      assert(!String(sec[1]).includes('Follow the example'), `Lesson ${idx} sec ${sIdx} has placeholder prose`);
      assert(String(sec[1]).length >= 220, `Lesson ${idx} sec ${sIdx} prose too short`);
    }
    assert(typeof l.exercise === 'string' && l.exercise.length >= 80, `Lesson ${idx} exercise prompt too short (${l.exercise?.length})`);
    for (const [qIdx, q] of (l.quiz || []).entries()) {
      assert(typeof q[0] === 'string' && q[0].length >= 34 && q[0].endsWith('?'), `Lesson ${idx} Q${qIdx} must be a complete question: ${q[0]}`);
      assert(!String(q[3]).includes('Revisit the explanation') && !String(q[3]).includes('Correct principle:'), `Lesson ${idx} Q${qIdx} has generic copy-pasted explanation`);
      assert(String(q[3]).length >= 32, `Lesson ${idx} Q${qIdx} explanation too short`);
    }
  }
});

test('all runnable Python labs fail on starter and pass 100% on reference solution', () => {
  const pyScript = `
import io, json, contextlib, traceback

with open('src/workspace/data/lessons.json', encoding='utf-8') as f:
    lessons = json.load(f)

def run_case(code, checks):
    out, err = io.StringIO(), io.StringIO()
    ns = {'__name__': '__main__'}
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        try:
            exec(code or '', ns)
        except Exception as exc:
            return False, f'exec error: {type(exc).__name__}: {exc}'
        ns['__stdout__'] = out.getvalue()
        for c in checks:
            try:
                exec(c['test'], ns)
            except Exception as exc:
                return False, f"check '{c.get('label')}' failed: {type(exc).__name__}: {exc}"
    return True, 'ok'

runnable = 0
total_checks = 0
presolved = []
broken_solutions = []
missing_checks = []

for idx, l in enumerate(lessons):
    if l.get('kind') == 'Python' or l.get('runnable') is True:
        runnable += 1
        checks = l.get('checks') or []
        total_checks += len(checks)
        if not checks:
            missing_checks.append(idx)
            continue
        ok_start, _ = run_case(l.get('starter', ''), checks)
        if ok_start:
            presolved.append(idx)
        ok_sol, detail = run_case(l.get('solution', ''), checks)
        if not ok_sol:
            broken_solutions.append({'idx': idx, 'detail': detail})

print(json.dumps({
    'runnable': runnable,
    'total_checks': total_checks,
    'missing_checks': missing_checks,
    'presolved': presolved,
    'broken_solutions': broken_solutions
}))
`;
  const raw = execFileSync('python3', ['-c', pyScript], { encoding: 'utf8' });
  const report = JSON.parse(raw);
  assert(report.runnable >= 85, `Expected >= 85 runnable extended labs, got ${report.runnable}`);
  assert(report.total_checks >= 180, `Expected >= 180 automated Python checks, got ${report.total_checks}`);
  assert.deepEqual(report.missing_checks, [], `Runnable lessons missing checks: ${report.missing_checks}`);
  assert.deepEqual(report.presolved, [], `Pre-solved starters found at indices: ${report.presolved}`);
  assert.deepEqual(report.broken_solutions, [], `Broken reference solutions: ${JSON.stringify(report.broken_solutions)}`);
});

test('all API endpoints enforce allowed HTTP methods and security headers', async () => {
  const cases = [
    [workspaceHandler, 'POST', 'GET'],
    [cloudHandler, 'DELETE', 'GET, PUT'],
    [assessmentsHandler, 'GET', 'POST'],
    [meHandler, 'DELETE', 'GET, PATCH'],
    [progressHandler, 'DELETE', 'GET, POST'],
    [studyEventsHandler, 'GET', 'POST'],
    [tutorHandler, 'GET', 'POST']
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
      [studyEventsHandler, 'POST'],
      [tutorHandler, 'POST']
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
      [studyEventsHandler, 'POST'],
      [tutorHandler, 'POST']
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

test('tutor payload validation, workspace context prompt, and per-user rate limit work safely', () => {
  assert(validateTutorPayload(null).error);
  assert(validateTutorPayload({ messages: [] }).error);
  assert(validateTutorPayload({ messages: [{ role: 'assistant', content: 'hi' }] }).error);

  const ok = validateTutorPayload({
    messages: [
      { role: 'system', content: 'ignored' },
      { role: 'user', content: 'Explain attention scaling' },
      { role: 'assistant', content: 'We divide by sqrt(d_k).' },
      { role: 'user', content: 'Why does variance grow with d_k?' }
    ],
    context: {
      lessonNumber: '3.4',
      lessonTitle: 'Attention and embeddings',
      code: 'def attn(q, k): pass',
      lastRun: 'FAIL: weighted_context'
    }
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.messages.length, 3);
  const sys = buildSystemPrompt(ok.context);
  assert(sys.includes('Attention and embeddings'));
  assert(sys.includes('def attn(q, k): pass'));
  assert(sys.includes('FAIL: weighted_context'));

  const userKey = 'rate-test-user-' + Date.now();
  const baseTs = 1_700_000_000_000;
  for (let i = 0; i < 20; i++) {
    assert.equal(checkRateLimit(userKey, baseTs + i * 1000).allowed, true);
  }
  const blocked = checkRateLimit(userKey, baseTs + 25_000);
  assert.equal(blocked.allowed, false);
  assert(blocked.retryAfterSec > 0);
});
