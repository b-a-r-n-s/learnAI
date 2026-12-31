/* learnAI — Core Authenticated Workspace Application */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const key = 'ai-learning-prototype-v1';
const progressKey = 'learnai-progress-v04';
const analyticsKey = 'learnai-analytics-v05';

let state = { read: false, passed: false, score: null, notes: '', attempts: {} };
let storageOK = true;
try {
  const raw = JSON.parse(window.learnAIStore.getItem(key) || '{}');
  if (raw && typeof raw === 'object') {
    state.read = raw.read === true;
    state.passed = raw.passed === true || raw.score === 3;
    state.score = Number.isInteger(raw.score) && raw.score >= 0 && raw.score <= 3 ? raw.score : null;
    state.notes = typeof raw.notes === 'string' ? raw.notes.slice(0, 12000) : '';
    if (raw.attempts && typeof raw.attempts === 'object') {
      for (let i = 0; i < 3; i++) {
        if (typeof raw.attempts[i] === 'string') state.attempts[i] = raw.attempts[i].slice(0, 12000);
      }
    }
  }
} catch {}

function save() {
  try {
    window.learnAIStore.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    storageOK = false;
    return false;
  }
}

let extra = {};
try {
  const raw = JSON.parse(window.learnAIStore.getItem(progressKey) || '{}');
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) extra = raw;
} catch {}

function moreState(i) {
  if (!extra[i] || typeof extra[i] !== 'object') extra[i] = { read: false, score: null, draft: '' };
  if (extra[i].score === 3) extra[i].passed = true;
  return extra[i];
}
function saveExtra() {
  try { window.learnAIStore.setItem(progressKey, JSON.stringify(extra)); } catch {}
}

let toastTimer, toastHideTimer;
function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  clearTimeout(toastTimer);
  clearTimeout(toastHideTimer);
  el.classList.remove('is-leaving');
  el.textContent = msg;
  el.hidden = false;
  void el.offsetWidth;
  toastTimer = setTimeout(() => {
    el.classList.add('is-leaving');
    toastHideTimer = setTimeout(() => {
      el.hidden = true;
      el.classList.remove('is-leaving');
    }, 180);
  }, 2500);
}
function animateIn(el, cls = 'view-enter') {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function glyph(name) {
  return '<svg class="ui-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#lai-' + name + '"></use></svg>';
}

function stats() {
  return [state, ...more.map((_, i) => moreState(i + 1))];
}
function lessonLink(i) {
  return i ? '#lesson-' + (i + 1) : '#lesson';
}
function lessonTitle(i) {
  return i === 0 ? 'Variables, objects and data types' : more[i - 1].title;
}
function lessonNumber(i) {
  return i === 0 ? '1.1' : more[i - 1].number;
}
function lessonIntro(i) {
  return i === 0
    ? 'Understand how Python represents information before using it to process data, configure models, and build intelligent systems.'
    : more[i - 1].intro;
}
function lessonCourse(i) {
  return i ? programmeCourses.find((c) => c.id === more[i - 1].course) : programmeCourses[0];
}
function isComplete(s) {
  return !!s && s.read === true && (s.passed === true || s.score === 3);
}
function isPythonLesson(i) {
  if (i === 0) return true;
  const l = more[i - 1];
  return Boolean(l && (l.kind === 'Python' || l.runnable === true));
}
function estimateMinutes(lesson) {
  const words = (lesson.sections || []).reduce((acc, sec) => acc + String(sec[1] || '').split(/\s+/).length, 0);
  const hasLab = lesson.kind === 'Python' || lesson.runnable;
  return Math.max(5, Math.round(words / 70) + (hasLab ? 8 : 5));
}

/* Analytics & Synced Preferences (Daily Goal + Bookmarks + Spaced Review + Projects + Sandbox live in learnai-analytics-v05) */
let metrics = { seconds: {}, days: {}, attempts: {}, module1: null, legacy: false, moduleRecords: {}, completions: {}, dailyGoal: 20, bookmarks: [], review: {}, displayName: '', projects: {}, snippets: [], sandboxCode: '' };
try {
  const raw = JSON.parse(window.learnAIStore.getItem(analyticsKey) || 'null');
  if (raw && typeof raw === 'object') {
    metrics.seconds = raw.seconds && typeof raw.seconds === 'object' ? raw.seconds : {};
    metrics.days = raw.days && typeof raw.days === 'object' ? raw.days : {};
    metrics.attempts = raw.attempts && typeof raw.attempts === 'object' ? raw.attempts : {};
    metrics.module1 = raw.module1 && typeof raw.module1 === 'object' ? raw.module1 : null;
    metrics.legacy = raw.legacy === true;
    metrics.moduleRecords = raw.moduleRecords && typeof raw.moduleRecords === 'object' ? raw.moduleRecords : {};
    metrics.completions = raw.completions && typeof raw.completions === 'object' ? raw.completions : {};
    metrics.dailyGoal = [15, 20, 30, 45, 60].includes(Number(raw.dailyGoal)) ? Number(raw.dailyGoal) : 20;
    metrics.bookmarks = Array.isArray(raw.bookmarks) ? [...new Set(raw.bookmarks.filter((n) => Number.isInteger(n) && n >= 0 && n <= more.length))] : [];
    metrics.review = raw.review && typeof raw.review === 'object' && !Array.isArray(raw.review) ? raw.review : {};
    metrics.displayName = typeof raw.displayName === 'string' ? raw.displayName.slice(0, 80) : '';
    metrics.projects = raw.projects && typeof raw.projects === 'object' && !Array.isArray(raw.projects) ? raw.projects : {};
    metrics.snippets = Array.isArray(raw.snippets) ? raw.snippets.slice(0, 20) : [];
    metrics.sandboxCode = typeof raw.sandboxCode === 'string' ? raw.sandboxCode.slice(0, 12000) : '';
  } else {
    metrics.legacy = stats().some((s) => s.read || Number.isInteger(s.score));
  }
} catch {}
if (!metrics.completions) metrics.completions = {};
if (!metrics.review) metrics.review = {};
stats().forEach((s, i) => { if (isComplete(s) && !metrics.completions[i]) metrics.completions[i] = 'historical'; });

function writeMetrics() {
  try { window.learnAIStore.setItem(analyticsKey, JSON.stringify(metrics)); } catch {}
}

/* Opportunistic normalized API sync (non-blocking; falls back seamlessly to /api/cloud snapshot) */
function bgApiSync(path, method, payload) {
  if (!window.learnAICloud || typeof window.learnAICloud.request !== 'function') return;
  window.learnAICloud.request(path, method, payload).catch(() => {});
}
function newUuidV4() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
function catalogLessonId(i) {
  return (typeof catalogLessonIds !== 'undefined' && catalogLessonIds[i]) ? catalogLessonIds[i] : null;
}

const REVIEW_INTERVALS = [0, 1, 3, 7, 14, 30];
function addDays(baseKey, days) {
  const d = new Date(baseKey + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return dayKey(d);
}
function scheduleReview(lessonIdx, score) {
  if (!metrics.review || typeof metrics.review !== 'object') metrics.review = {};
  const today = dayKey();
  const prev = metrics.review[lessonIdx] || { box: 0 };
  if (score < 3) {
    metrics.review[lessonIdx] = { box: 1, due: today, last: today, lastScore: score };
  } else {
    const nextBox = Math.min(5, (Number(prev.box) || 0) + 1);
    metrics.review[lessonIdx] = { box: nextBox, due: addDays(today, REVIEW_INTERVALS[nextBox]), last: today, lastScore: score };
  }
  writeMetrics();
}
function isReviewDue(lessonIdx) {
  const entry = metrics.review && metrics.review[lessonIdx];
  const s = stats()[lessonIdx];
  if (entry && typeof entry.due === 'string' && entry.due <= dayKey()) return true;
  if (s && Number.isInteger(s.score) && s.score < 3) return true;
  return false;
}
function dueReviewIndices() {
  return Array.from({ length: more.length + 1 }, (_, i) => i).filter((i) => isReviewDue(i));
}

async function gradeAssessment(lessonIndex, answers, localFallback) {
  if (window.learnAICloud && typeof window.learnAICloud.request === 'function') {
    try {
      const data = await window.learnAICloud.request('/api/assessments', 'POST', { lessonIndex, answers });
      if (data && Number.isInteger(data.score) && Array.isArray(data.results)) {
        return { ...data, verified: true };
      }
    } catch {}
  }
  return { ...localFallback(), verified: false };
}
function isBookmarked(i) {
  return Array.isArray(metrics.bookmarks) && metrics.bookmarks.includes(i);
}
function toggleBookmark(i) {
  if (!Array.isArray(metrics.bookmarks)) metrics.bookmarks = [];
  const idx = metrics.bookmarks.indexOf(i);
  if (idx >= 0) {
    metrics.bookmarks.splice(idx, 1);
    toast('Removed bookmark');
  } else {
    metrics.bookmarks.push(i);
    toast('Lesson bookmarked');
  }
  writeMetrics();
  updateBookmarkUI(i);
  dashboard();
  filterCurriculum();
}
function updateBookmarkUI(i) {
  const on = isBookmarked(i);
  const btn = i === 0 ? $('#lesson1Bookmark') : $('#extBookmark');
  if (btn) {
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '★ Bookmarked' : '☆ Bookmark';
  }
}

function dayKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function dayRecord(k = dayKey()) {
  if (!metrics.days[k] || typeof metrics.days[k] !== 'object') metrics.days[k] = { seconds: 0, action: false };
  return metrics.days[k];
}
function num(n) { return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0; }
function activeDay(k) { const d = metrics.days[k]; return !!d && (d.action === true || num(d.seconds) >= 60); }
function dayAgo(n) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return dayKey(d); }

function streaks() {
  let current = 0;
  for (let i = activeDay(dayAgo(0)) ? 0 : 1; i < 3660 && activeDay(dayAgo(i)); i++) current++;
  let best = 0, run = 0, prior = null;
  Object.keys(metrics.days).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && activeDay(k)).sort().forEach((k) => {
    const date = new Date(k + 'T12:00:00');
    if (prior) {
      const p = new Date(prior);
      p.setDate(p.getDate() + 1);
      run = dayKey(p) === k ? run + 1 : 1;
    } else run = 1;
    prior = date;
    best = Math.max(best, run);
  });
  return { current, best };
}

function duration(n) {
  n = Math.floor(num(n));
  if (!n) return '—';
  if (n < 60) return '<1 min';
  const m = Math.floor(n / 60);
  return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + ' min';
}
function attemptTotals() {
  return Object.values(metrics.attempts).reduce((a, x) => ({
    correct: a.correct + num(x && x.correct),
    total: a.total + num(x && x.total),
    count: a.count + num(x && x.count)
  }), { correct: 0, total: 0, count: 0 });
}

function recordAction(i, score) {
  flushTime();
  const today = dayRecord();
  today.action = true;
  const s = stats()[i];
  if (isComplete(s)) {
    if (!metrics.completions || typeof metrics.completions !== 'object') metrics.completions = {};
    if (!metrics.completions[i]) {
      metrics.completions[i] = dayKey();
      today.completed = (Number.isInteger(today.completed) ? today.completed : 0) + 1;
    }
  }
  if (Number.isInteger(score) && score >= 0 && score <= 3) {
    const a = metrics.attempts[i] || { correct: 0, total: 0, count: 0 };
    metrics.attempts[i] = { correct: num(a.correct) + score, total: num(a.total) + 3, count: num(a.count) + 1 };
  }
  checkModule();
  writeMetrics();
  renderAnalytics();
}

function checkModule() {
  if (!metrics.moduleRecords) metrics.moduleRecords = {};
  if (metrics.module1 && !metrics.moduleRecords[1]) metrics.moduleRecords[1] = metrics.module1;
  const states = stats();
  courseModules.forEach((m) => {
    if (!metrics.moduleRecords[m.number] && m.ids.every((i) => isComplete(states[i]))) {
      metrics.moduleRecords[m.number] = {
        seconds: m.ids.reduce((a, i) => a + num(metrics.seconds[i]), 0),
        partial: m.ids.some((i) => metrics.completions[i] === 'historical') || (m.number === 1 && metrics.legacy),
        date: dayKey()
      };
    }
  });
  writeMetrics();
}

function metricText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function downloadMarkdown(filename, title, bodyText) {
  const md = '# ' + title + '\n\n' + (bodyText || '') + '\n';
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

/* Highlight and wire copy + inline run buttons inside a root container */
function enhanceCodeBlocks(root) {
  if (!root) return;
  root.querySelectorAll('.code').forEach((box) => {
    const codeEl = box.querySelector('pre code');
    if (codeEl && !codeEl.dataset.highlighted) {
      const raw = codeEl.textContent || '';
      codeEl.dataset.rawCode = raw;
      codeEl.innerHTML = highlightCode(raw);
      codeEl.dataset.highlighted = '1';
    }
    const copyBtn = box.querySelector('.copy');
    if (copyBtn && !copyBtn.dataset.wired) {
      copyBtn.dataset.wired = '1';
      copyBtn.addEventListener('click', async () => {
        const text = (codeEl && codeEl.dataset.rawCode) || box.querySelector('pre').innerText;
        try {
          await navigator.clipboard.writeText(text);
          copyBtn.textContent = 'Copied ✓';
          toast('Code copied to clipboard');
          setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1500);
        } catch {
          toast('Copy unavailable. Select the code manually.');
        }
      });
    }
    const runBtn = box.querySelector('.run-snippet');
    if (runBtn && !runBtn.dataset.wired) {
      runBtn.dataset.wired = '1';
      runBtn.addEventListener('click', async () => {
        const text = (codeEl && codeEl.dataset.rawCode) || box.querySelector('pre').innerText;
        let out = box.querySelector('.snippet-output');
        if (!out) {
          out = document.createElement('div');
          out.className = 'snippet-output';
          box.appendChild(out);
        }
        runBtn.disabled = true;
        out.classList.remove('is-error');
        out.textContent = 'Loading Python 3…';
        const res = await runPythonCode(text, [], (st) => { out.textContent = st; });
        runBtn.disabled = false;
        if (!res.ok || res.error) {
          out.classList.add('is-error');
          out.textContent = res.error || res.stderr || 'Execution failed.';
        } else {
          out.textContent = (res.stdout || '(completed with no output)').trimEnd() + '  [' + res.ms + ' ms]';
        }
      });
    }
  });
}

/* Lesson 1 setup */
const L1_LABS = [
  {
    starter: '# Define the 5 variables below and print each variable\'s type\nmodel_name = \nepochs = \nlearning_rate = \nlogging_enabled = \ntest_score = \n',
    checks: [
      { label: 'model_name is a non-empty str', test: 'assert isinstance(model_name, str) and len(model_name) > 0' },
      { label: 'epochs equals 25 (int)', test: 'assert epochs == 25 and type(epochs) is int' },
      { label: 'learning_rate equals 0.001 (float)', test: 'assert abs(learning_rate - 0.001) < 1e-9 and isinstance(learning_rate, float)' },
      { label: 'logging_enabled is True (bool)', test: 'assert logging_enabled is True' },
      { label: 'test_score is None', test: 'assert test_score is None' },
      { label: 'Printed all five type names', test: 'for t in ("str", "int", "float", "bool", "NoneType"): assert t in __stdout__, f"Missing {t} in output"' }
    ]
  },
  {
    starter: 'batch_size = 32\ninitial_size = batch_size\nbatch_size = 64\nprint(initial_size, batch_size)\n# Why does initial_size stay 32?\n',
    checks: []
  },
  {
    starter: 'scores = [72, 81, 90]\n# Create a shallow copy named backup, then append 97 to scores\nbackup = \n\nprint(scores)\nprint(backup)\n',
    checks: [
      { label: 'scores includes 97', test: 'assert scores == [72, 81, 90, 97], f"Expected [72, 81, 90, 97], got {scores}"' },
      { label: 'backup stays unchanged', test: 'assert backup == [72, 81, 90], f"Expected [72, 81, 90], got {backup}"' },
      { label: 'backup is a distinct list object', test: 'assert backup is not scores, "backup must be a separate copy"' }
    ]
  }
];

function render() {
  const status = state.read ? 'Reading completed' : 'Lesson 1 of 102';
  metricText('topStatus', status);
  const doneCount = stats().filter(isComplete).length;
  $('#topProgress').style.width = Math.max(state.read ? 1 : 0, Math.round((doneCount / stats().length) * 100)) + '%';
  $('#readBtn').textContent = state.read ? 'Continue to practice →' : 'Finish reading → practice';
  $('#readBtn').disabled = false;
  metricText('readLabel', state.read ? 'Reading completed' : 'Not completed');
  $('#readTrack').style.width = state.read ? '100%' : '0%';
  metricText('sideReading', 'Reading: ' + (state.read ? 'completed' : 'not completed'));
  const q = state.score === null ? 'not attempted' : `${state.score}/3 on last attempt`;
  metricText('sideQuiz', 'Knowledge check: ' + q);
  metricText('checkLabel', 'Knowledge check: ' + q + '.');
  metricText('journeyRead', state.read ? 'Reading complete' : 'Not completed');
  metricText('journeyPractice', Object.values(state.attempts).filter((x) => x.trim()).length + ' of 3 drafts');
  metricText('journeyCheck', state.score === null ? 'Not attempted' : state.score + '/3 correct');
  metricText('dashReading', state.read ? '1 / 1' : '0 / 1');
  $('#dashProgress').style.width = state.read ? '100%' : '0%';
  metricText('dashDrafts', Object.values(state.attempts).filter((x) => x.trim()).length + ' / 3');
  metricText('dashQuiz', state.score === null ? 'Not attempted' : state.score + ' / 3 correct');
  updateBookmarkUI(0);
  dashboard();
}

const tabs = $$('.tab');
function show(id, scroll = true) {
  if (!tabs.some((x) => x.dataset.tab === id)) return;
  tabs.forEach((t) => {
    const on = t.dataset.tab === id;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.dataset.tab).hidden = !on;
  });
  $('#toc').hidden = id !== 'learn';
  if (scroll) {
    $('.tabs').scrollIntoView({ block: 'nearest' });
    tabs.find((t) => t.dataset.tab === id).focus({ preventScroll: true });
  }
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => show(t.dataset.tab, false));
  t.addEventListener('keydown', (e) => {
    let j = i;
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') j = (i + tabs.length - 1) % tabs.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = tabs.length - 1;
    else return;
    e.preventDefault();
    show(tabs[j].dataset.tab, false);
    tabs[j].focus();
  });
});
$$('[data-go]').forEach((b) => b.addEventListener('click', () => show(b.dataset.go)));
$('#menu').addEventListener('click', () => {
  const target = $(document.body.dataset.view === 'extended' ? '#extendedOutline' : '#outline');
  if (!target) return;
  const on = target.classList.toggle('open');
  $('#menu').setAttribute('aria-expanded', String(on));
});
$('#lesson1Bookmark').addEventListener('click', () => toggleBookmark(0));
$('#lesson1Coach').addEventListener('click', () => { if (window.openStudyCoach) window.openStudyCoach('chat'); });
$('#readBtn').addEventListener('click', () => {
  state.read = true;
  const ok = save();
  recordAction(0);
  const cid = catalogLessonId(0);
  if (cid) bgApiSync('/api/progress', 'POST', { action: 'read', lessonId: cid });
  render();
  toast(ok ? 'Reading progress saved' : 'Reading completed for this session only');
  show('practice');
});

/* Lesson 1 Quiz */
const questions = [
  { q: 'What is the type of the object assigned in epochs = "25"?', options: ['int', 'str', 'float', 'bool'], answer: 1, why: 'Quotation marks make this a string, even though its characters are digits.' },
  { q: 'After a = 10; b = a; a = 20, what is the value of b?', options: ['20', 'None', '10', 'An error'], answer: 2, why: 'Rebinding a changes only that name. b still refers to the original integer.' },
  { q: 'After x = [1, 2]; y = x; x.append(3), what does y contain?', options: ['[1, 2, 3]', '[1, 2]', '[3]', 'None'], answer: 0, why: 'Both names refer to the same mutable list, so appending through x is visible through y.' }
];
const qbox = $('#questions');
questions.forEach((q, i) => {
  const f = document.createElement('fieldset');
  f.className = 'question';
  const legend = document.createElement('legend');
  legend.textContent = `${i + 1}. ${q.q}`;
  f.append(legend);
  q.options.forEach((o, j) => {
    const l = document.createElement('label');
    l.className = 'option';
    const radio = document.createElement('input');
    radio.type = 'radio'; radio.name = `q${i}`; radio.value = j; radio.required = true;
    const span = document.createElement('span');
    span.textContent = o;
    l.append(radio, span);
    f.append(l);
  });
  const feedback = document.createElement('p');
  feedback.className = 'feedback'; feedback.id = `f${i}`; feedback.setAttribute('aria-live', 'polite');
  f.append(feedback);
  qbox.append(f);
});
$('#quiz').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  const answers = questions.map((_, i) => Number(data.get(`q${i}`)));
  const graded = await gradeAssessment(0, answers, () => {
    let sc = 0;
    const results = questions.map((q, i) => {
      const ok = answers[i] === q.answer;
      if (ok) sc++;
      return { correct: ok, explanation: q.why };
    });
    return { score: sc, results };
  });
  graded.results.forEach((r, i) => {
    const f = $(`#f${i}`);
    f.textContent = (r.correct ? 'Correct. ' : 'Review this concept. ') + r.explanation;
    f.className = 'feedback ' + (r.correct ? 'good' : 'bad');
  });
  state.score = graded.score;
  if (graded.score === 3) state.passed = true;
  const ok = save();
  scheduleReview(0, graded.score);
  recordAction(0, graded.score);
  render();
  $('#quizResult').textContent = `${graded.score}/3 correct. ${graded.score === 3 ? 'All three concepts verified!' : 'Review the feedback and try again.'}${graded.verified ? ' (Server verified)' : ''}${ok ? '' : ' (Session only)'}`;
});
$('#resetQuiz').addEventListener('click', () => {
  $('#quiz').reset();
  $$('.feedback').forEach((f) => { f.textContent = ''; f.className = 'feedback'; });
  $('#quizResult').textContent = '';
  const firstInput = $('#questions input');
  if (firstInput) firstInput.focus();
});

/* Lesson 1 Interactive Reference Stepper */
const labStates = [
  { epoch: '10', previous: 'Unbound', explanation: 'The name epochs is bound to the integer object 10.' },
  { epoch: '10', previous: '10', explanation: 'Both names now refer to the same integer object.' },
  { epoch: '20', previous: '10', explanation: 'Rebinding epochs changes its reference, not the object previously referenced by previous_epochs.' }
];
let labIndex = 0;
function renderLab() {
  const s = labStates[labIndex];
  $('#labStep').textContent = 'STEP ' + (labIndex + 1) + ' OF 3';
  $('#labEpoch').textContent = s.epoch;
  $('#labPrevious').textContent = s.previous;
  $('#labExplanation').textContent = s.explanation;
  $$('#labLines .lab-line').forEach((line, i) => line.classList.toggle('current', i === labIndex));
  $('#labBack').disabled = labIndex === 0;
  $('#labNext').textContent = labIndex === 2 ? 'Replay' : 'Next statement';
}
$('#labBack').addEventListener('click', () => { if (labIndex > 0) labIndex--; renderLab(); });
$('#labNext').addEventListener('click', () => { labIndex = (labIndex + 1) % labStates.length; renderLab(); });
renderLab();

/* Lesson 1 Python Studios */
$$('#lessonView .exercise').forEach((article, i) => {
  const cfg = L1_LABS[i] || { starter: '', checks: [] };
  const studio = document.createElement('div');
  studio.className = 'py-studio';
  studio.innerHTML =
    '<div class="py-toolbar">' +
      '<span class="py-lang">Python 3</span>' +
      '<button type="button" class="py-btn run" data-run>▶ Run</button>' +
      (cfg.checks.length ? '<button type="button" class="py-btn check" data-check>✓ Check (' + cfg.checks.length + ')</button>' : '') +
      '<button type="button" class="py-btn" data-reset>Reset</button>' +
      '<span class="py-status" data-status>Ready · ⌘↵ to run</span>' +
    '</div>' +
    '<label class="visually-hidden" for="attempt' + i + '">Python editor for exercise ' + (i + 1) + '</label>' +
    '<textarea id="attempt' + i + '" class="attempt" spellcheck="false" maxlength="12000" placeholder="Write Python 3 code here…"></textarea>' +
    '<div class="py-console" data-console hidden></div>';

  const status = document.createElement('p');
  status.className = 'attempt-status';
  status.textContent = 'Auto-saved to your synced workspace.';

  const firstDetail = article.querySelector('details');
  article.insertBefore(studio, firstDetail);
  article.insertBefore(status, firstDetail);

  const input = studio.querySelector('textarea');
  const statusBadge = studio.querySelector('[data-status]');
  const consoleEl = studio.querySelector('[data-console]');
  const runBtn = studio.querySelector('[data-run]');
  const checkBtn = studio.querySelector('[data-check]');
  const resetBtn = studio.querySelector('[data-reset]');

  input.value = state.attempts[i] || cfg.starter;
  input.addEventListener('input', () => {
    state.attempts[i] = input.value;
    const ok = save();
    status.textContent = ok ? 'Draft saved.' : 'Storage unavailable; draft is session-only.';
    render();
  });

  const execute = async (withChecks) => {
    runBtn.disabled = true;
    if (checkBtn) checkBtn.disabled = true;
    const res = await runPythonCode(input.value, withChecks ? cfg.checks : [], (st) => { statusBadge.textContent = st; });
    runBtn.disabled = false;
    if (checkBtn) checkBtn.disabled = false;
    const passedAll = res.checks.length && res.checks.every((c) => c.passed);
    statusBadge.textContent = withChecks && res.checks.length
      ? (passedAll ? 'All checks passed ✓' : res.checks.filter((c) => c.passed).length + '/' + res.checks.length + ' checks passed')
      : (res.ok ? 'Ran in ' + res.ms + ' ms' : 'Error');
    window.__lastPythonRun = {
      lessonIndex: 0,
      ok: Boolean(res.ok),
      stdout: res.stdout || '',
      stderr: res.stderr || '',
      error: res.error || '',
      checks: Array.isArray(res.checks) ? res.checks : [],
      ts: Date.now()
    };
    renderPythonResult(consoleEl, res);
  };

  runBtn.addEventListener('click', () => execute(false));
  if (checkBtn) checkBtn.addEventListener('click', () => execute(true));
  resetBtn.addEventListener('click', () => {
    input.value = cfg.starter;
    state.attempts[i] = cfg.starter;
    save();
    consoleEl.hidden = true;
    statusBadge.textContent = 'Reset to starter';
  });
  attachEditorShortcuts(input, () => execute(cfg.checks.length > 0));
});

/* Lesson 1 Notes */
function updateNoteCount() {
  metricText('noteCount', (state.notes || '').length + ' / 12,000 chars');
}
$('#noteText').value = state.notes;
updateNoteCount();
$('#noteText').addEventListener('input', (e) => {
  state.notes = e.target.value;
  const ok = save();
  updateNoteCount();
  metricText('noteStatus', ok ? 'Saved to your workspace.' : 'Storage unavailable; session only.');
});
$('#exportNote').addEventListener('click', () => {
  downloadMarkdown('learnai-1-1-notes.md', 'Lesson 1.1 — Variables, objects and data types', state.notes);
  toast('Notes exported as Markdown');
});
$('#clearNote').addEventListener('click', () => {
  if (!state.notes || confirm('Clear your notes for this lesson?')) {
    state.notes = '';
    $('#noteText').value = '';
    updateNoteCount();
    metricText('noteStatus', save() ? 'Notes cleared.' : 'Notes cleared for this session.');
  }
});

enhanceCodeBlocks($('#lessonView'));

/* Dashboard & Curriculum State */
const dailyGoalSelect = $('#dailyGoalSelect');
if (dailyGoalSelect) {
  dailyGoalSelect.value = String(metrics.dailyGoal || 20);
  dailyGoalSelect.addEventListener('change', () => {
    metrics.dailyGoal = Number(dailyGoalSelect.value) || 20;
    writeMetrics();
    renderDailyGoal();
    bgApiSync('/api/me', 'PATCH', { dailyGoalMinutes: metrics.dailyGoal });
    toast('Daily goal set to ' + metrics.dailyGoal + ' min');
  });
}

function renderDailyGoal() {
  const goal = metrics.dailyGoal || 20;
  const todaySec = num(dayRecord().seconds);
  const mins = Math.floor(todaySec / 60);
  const pct = Math.min(100, Math.round((todaySec / (goal * 60)) * 100));
  metricText('dailyGoalProgress', mins + ' / ' + goal + ' min' + (pct >= 100 ? ' ✓' : ''));
  const bar = $('#dailyGoalBar');
  if (bar) bar.style.width = pct + '%';
}

function dashboard() {
  const states = stats();
  const total = states.length;
  const read = states.filter((x) => x.read).length;
  const pass = states.filter((x) => x.passed === true || x.score === 3).length;

  [['readRing', read], ['passRing', pass]].forEach(([id, n]) => {
    const p = Math.round((n / total) * 100);
    $('#' + id + 'Arc').setAttribute('stroke-dasharray', p + ' ' + (100 - p));
    $('#' + id + 'Value').textContent = p + '%';
    $('#' + id + 'Detail').textContent = n + ' / ' + total;
    $('#' + id + 'Value').parentElement.setAttribute('aria-label', p + ' percent');
  });

  renderDailyGoal();
  renderReviewPanel();

  const next = states.findIndex((x) => !isComplete(x));
  let recent = null;
  try {
    const r = window.learnAIStore.getItem('learnai-last-lesson');
    if (r !== null && /^\d+$/.test(r)) recent = Number(r);
  } catch {}
  const i = recent !== null && recent >= 0 && recent < total && !isComplete(states[recent]) ? recent : (next < 0 ? total - 1 : next);
  const c = lessonCourse(i);

  metricText('dashTitle', lessonTitle(i));
  metricText('dashIntro', lessonIntro(i));
  metricText('dashModule', c.title.toUpperCase() + ' / ' + (i === 0 ? '01' : String(more[i - 1].localModule).padStart(2, '0')));
  $('#heroResume').href = lessonLink(i);
  $('#heroResume').textContent = next < 0 ? 'Review learning ↗' : (states.some((x) => x.read || x.score !== null) || recent !== null ? 'Resume learning ↗' : 'Start learning ↗');
  metricText('activeCourseLabel', c.title.toUpperCase());

  /* Division Mastery Strip */
  const divStrip = $('#divisionStrip');
  if (divStrip) {
    divStrip.innerHTML = divisionNames.map((name, idx) => {
      const divId = idx + 1;
      const divCourses = programmeCourses.filter((pc) => pc.division === divId);
      const ids = divCourses.flatMap((pc) => pc.ids);
      const done = ids.filter((id) => isComplete(states[id])).length;
      const pct = ids.length ? Math.round((done / ids.length) * 100) : 0;
      return '<a class="div-card" href="#division-' + divId + '">' +
        '<div class="div-card-top"><span>0' + divId + '</span><span>' + pct + '%</span></div>' +
        '<strong>' + escapeHTML(name) + '</strong>' +
        '<small>' + done + ' / ' + ids.length + ' lessons</small>' +
        '<div class="div-card-bar"><span style="width:' + pct + '%"></span></div>' +
      '</a>';
    }).join('');
  }

  /* Active Course Path */
  $('#activeCoursePath').innerHTML = c.modules.map((n) => {
    const m = courseModules[n - 1];
    const done = m.ids.filter((j) => isComplete(states[j])).length;
    const first = m.ids.find((j) => !isComplete(states[j]));
    return '<a href="' + lessonLink(first === undefined ? m.ids[0] : first) + '" class="path-node ' + (done === m.ids.length ? 'done' : '') + '">' +
      '<span class="path-num">' + String(m.local).padStart(2, '0') + '</span>' +
      '<span class="path-name">' + escapeHTML(m.name) + '</span>' +
      '<span class="path-arrow">' + glyph('external') + '</span>' +
      '<small>' + done + ' / ' + m.ids.length + ' completed</small>' +
      '<div class="module-mini-track"><span style="width:' + (done / m.ids.length) * 100 + '%"></span></div>' +
    '</a>';
  }).join('');

  /* Curriculum Progress Counters */
  courseModules.forEach((m) => {
    const n = m.ids.filter((j) => isComplete(states[j])).length;
    metricText('moduleStatus' + m.number, n + ' / ' + m.ids.length + ' complete');
  });
  programmeCourses.forEach((pc) => {
    const n = pc.ids.filter((j) => isComplete(states[j])).length;
    metricText('courseStatus' + pc.id.replace('.', '-'), n + ' / ' + pc.ids.length + ' complete');
  });
  $$('.division').forEach((d, idx) => {
    const ids = programmeCourses.filter((pc) => pc.division === idx + 1).flatMap((pc) => pc.ids);
    const done = ids.filter((j) => isComplete(states[j])).length;
    const el = d.querySelector('.div-state');
    if (el) el.textContent = done + ' / ' + ids.length;
  });

  document.querySelectorAll('[data-curriculum-lesson]').forEach((a) => {
    const idx = Number(a.dataset.curriculumLesson);
    const s = states[idx];
    const done = isComplete(s);
    a.classList.toggle('is-complete', done);
    a.dataset.bookmarked = String(isBookmarked(idx));
    const bm = a.querySelector('.bm-badge');
    if (bm) bm.hidden = !isBookmarked(idx);
    const label = a.querySelector('small');
    if (label) label.innerHTML = done ? 'Done ' + glyph('done') : s.read ? 'Resume ' + glyph('forward') : 'Open ' + glyph('forward');
  });

  /* Mark completed lessons in Lesson 1 outline */
  document.querySelectorAll('#outline [data-course-link]').forEach((a) => {
    const idx = Number(a.dataset.courseLink);
    a.classList.toggle('is-done', isComplete(states[idx]));
  });

  $('#firstNext').hidden = !isComplete(state);
}

/* Extended Lessons 2..102 */
let extIndex = 0;
let extTab = 'learn';

function extShow(tab) {
  extTab = tab;
  document.querySelectorAll('[data-ext-tab]').forEach((b) => {
    const on = b.dataset.extTab === tab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });
  document.querySelectorAll('[data-ext-panel]').forEach((p) => {
    p.hidden = p.dataset.extPanel !== tab;
  });
  window.scrollTo(0, 0);
}

function updateExtendedSidebar(s) {
  metricText('extSideStatus', isComplete(s) ? 'Lesson completed' : s.read ? 'Reading completed' : 'In progress');
  const track = $('#extSideTrack');
  if (track) track.style.width = isComplete(s) ? '100%' : (s.read ? '55%' : '0%');
  metricText('extSideCheck', s.score === null ? 'Knowledge check: not attempted.' : 'Knowledge check: ' + s.score + '/3.');
}

function showExtra(i) {
  const lesson = more[i - 1];
  const s = moreState(i);
  if (!lesson) return;
  extIndex = i;
  const E = escapeHTML;
  const c = lessonCourse(i);
  const following = more[i];
  const next = following ? lessonLink(i + 1) : '#curriculum';
  const prev = lessonLink(i - 1);
  const nextLabel = !following
    ? 'View programme →'
    : following.course !== lesson.course
      ? 'Continue to ' + lessonCourse(i + 1).title + ' →'
      : following.module !== lesson.module
        ? 'Continue to module ' + String(following.localModule).padStart(2, '0') + ' →'
        : 'Continue to next lesson →';
  const pyEnabled = isPythonLesson(i);
  const states = stats();
  const estMin = estimateMinutes(lesson);

  metricText('extendedDivisionName', divisionNames[c.division - 1]);
  metricText('extendedCourseName', c.title);
  $('#extendedLinks').innerHTML = c.modules.map((n) => {
    const m = courseModules[n - 1];
    return '<details class="outline-module" ' + (m.number === lesson.module ? 'open' : '') + ' data-outline-module="' + m.number + '">' +
      '<summary>' + String(m.local).padStart(2, '0') + ' / ' + E(m.name) + '</summary>' +
      m.ids.map((j) =>
        '<a class="lesson-nav' + (isComplete(states[j]) ? ' is-done' : '') + '" href="' + lessonLink(j) + '" data-extended-link="' + j + '">' +
        '<span>' + E(lessonNumber(j)) + '</span><span>' + E(lessonTitle(j)) + '</span></a>'
      ).join('') +
    '</details>';
  }).join('') + '<a class="plain-link" style="margin-top:12px" href="#curriculum">All courses ↗</a>';

  /* Right-rail TOC */
  const extToc = $('#extToc');
  if (extToc) {
    extToc.innerHTML = lesson.sections.map((sec, idx) =>
      '<a href="#ext-sec-' + idx + '" data-toc-jump="' + idx + '">0' + (idx + 1) + ' · ' + E(sec[0]) + '</a>'
    ).join('');
    extToc.querySelectorAll('[data-toc-jump]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        extShow('learn');
        const target = document.getElementById('ext-sec-' + a.dataset.tocJump);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  const starterCode = typeof lesson.starter === 'string' ? lesson.starter : '';
  const checks = Array.isArray(lesson.checks) ? lesson.checks : [];
  const pitfalls = Array.isArray(lesson.pitfalls) ? lesson.pitfalls : [];

  const formatLessonProse = (text) => {
    const fmtInline = (s) => E(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    return String(text || '')
      .trim()
      .split(/\n{2,}/)
      .filter(Boolean)
      .map((block) => {
        const lines = block.split('\n');
        if (lines.length > 0 && lines.every((ln) => /^\s*[-*•]\s+/.test(ln))) {
          return '<ul>' + lines.map((ln) => '<li>' + fmtInline(ln.replace(/^\s*[-*•]\s+/, '')) + '</li>').join('') + '</ul>';
        }
        return '<p>' + lines.map(fmtInline).join('<br>') + '</p>';
      })
      .join('');
  };
  const outcomes = Array.isArray(lesson.outcomes) ? lesson.outcomes : [];
  const takeaway = typeof lesson.takeaway === 'string' ? lesson.takeaway.trim() : '';

  $('#extendedMain').innerHTML =
    '<div class="extended-top">' +
      '<a href="#curriculum">← Curriculum</a>' +
      '<div class="lesson-meta-bar">' +
        '<span class="pill">' + (pyEnabled ? 'Python Lab' : 'Core') + ' · ' + E(lesson.number) + '</span>' +
        '<span class="subtle">~' + estMin + ' min</span>' +
        '<button type="button" class="ghost-btn" id="extCoach">✦ Coach</button>' +
        '<button type="button" class="ghost-btn" id="extBookmark" aria-pressed="' + String(isBookmarked(i)) + '">' + (isBookmarked(i) ? '★ Bookmarked' : '☆ Bookmark') + '</button>' +
      '</div>' +
    '</div>' +
    '<div class="crumb">' + E(divisionNames[c.division - 1]) + ' / ' + E(c.title) + ' / Module ' + String(lesson.localModule).padStart(2, '0') + '</div>' +
    '<h1>' + E(lesson.title) + '</h1>' +
    '<p class="lede">' + E(lesson.intro) + '</p>' +
    '<nav class="extended-tabs" role="tablist" aria-label="Lesson sections">' +
      '<button type="button" data-ext-tab="learn" role="tab">Learn</button>' +
      '<button type="button" data-ext-tab="practice" role="tab">Practice' + (pyEnabled ? ' · Python' : '') + '</button>' +
      '<button type="button" data-ext-tab="check" role="tab">Knowledge check</button>' +
      '<button type="button" data-ext-tab="resources" role="tab">Resources</button>' +
      '<button type="button" data-ext-tab="notes" role="tab">Notes</button>' +
    '</nav>' +

    '<section data-ext-panel="learn">' +
      (outcomes.length
        ? '<div class="lesson-outcomes"><span class="eyebrow">IN THIS LESSON</span><ul>' +
            outcomes.map((o) => '<li>' + formatLessonProse(o).replace(/^<p>|<\/p>$/g, '') + '</li>').join('') +
          '</ul></div>'
        : '') +
      lesson.sections.map((x, n) => {
        const snippetIsPy = Boolean(x[2]) && (lesson.kind === 'Python' || (pyEnabled && !/^\s*(git |curl |http|POST |GET |PUT |DELETE |# |Task:|Issue:|Event contract:)/i.test(x[2])));
        return '<article class="extended-section" id="ext-sec-' + n + '">' +
          '<h2>0' + (n + 1) + '. ' + E(x[0]) + '</h2>' +
          '<div class="section-prose">' + formatLessonProse(x[1]) + '</div>' +
          (x[2]
            ? '<div class="code" data-lang="' + (snippetIsPy ? 'python' : 'text') + '">' +
                '<div class="codebar"><span>' + E(snippetIsPy ? 'Python 3 · example' : (lesson.kind || 'Example')) + '</span>' +
                '<div class="codebar-actions">' +
                  (snippetIsPy ? '<button type="button" class="run-snippet">▶ Run</button>' : '') +
                  '<button type="button" class="copy">Copy</button>' +
                '</div></div>' +
                '<pre><code>' + E(x[2]) + '</code></pre>' +
              '</div>'
            : '') +
        '</article>';
      }).join('') +
      (lesson.visualLab ? '<div id="extVisualLab"></div>' : '') +
      (takeaway
        ? '<div class="callout takeaway"><strong>Key takeaway</strong>' + formatLessonProse(takeaway) + '</div>'
        : '') +
      (pitfalls.length
        ? '<div class="callout pitfall"><strong>Common pitfalls</strong><ul>' +
            pitfalls.map((p) => '<li>' + formatLessonProse(p).replace(/^<p>|<\/p>$/g, '') + '</li>').join('') +
          '</ul></div>'
        : '') +
      '<div class="actions"><button type="button" id="extFinish" class="primary">' + (s.read ? 'Continue to practice →' : 'Finish reading → practice') + '</button></div>' +
    '</section>' +

    '<section data-ext-panel="practice" hidden>' +
      '<h2>' + (pyEnabled ? 'Practice in Python 3' : 'Apply the concept') + '</h2>' +
      '<article class="exercise">' +
        '<div class="section-prose">' + formatLessonProse(lesson.exercise) + '</div>' +
        (pyEnabled
          ? '<div class="py-studio">' +
              '<div class="py-toolbar">' +
                '<span class="py-lang">Python 3</span>' +
                '<button type="button" class="py-btn run" id="extRunPy">▶ Run</button>' +
                (checks.length ? '<button type="button" class="py-btn check" id="extCheckPy">✓ Check (' + checks.length + ')</button>' : '') +
                '<button type="button" class="py-btn" id="extResetPy">Reset</button>' +
                '<button type="button" class="py-btn" id="extLoadSol">Load solution</button>' +
                '<span class="py-status" id="extPyStatus">Ready · ⌘↵ to run</span>' +
              '</div>' +
              '<label class="visually-hidden" for="extDraft">Python code editor</label>' +
              '<textarea id="extDraft" class="attempt" spellcheck="false" maxlength="12000" placeholder="Write Python 3 code here…"></textarea>' +
              '<div class="py-console" id="extPyConsole" hidden></div>' +
            '</div>'
          : '<label class="attempt-label" for="extDraft">YOUR ENGINEERING WORK / DESIGN DRAFT</label>' +
            '<textarea id="extDraft" class="attempt" spellcheck="false" maxlength="12000" placeholder="Sketch your design, equations, or reasoning here…"></textarea>') +
        '<p class="attempt-status">Auto-saved to your synced workspace.</p>' +
        '<details><summary>Hint</summary><div class="section-prose">' + formatLessonProse(lesson.hint) + '</div></details>' +
        '<details><summary>Reference solution</summary><div class="code" data-lang="' + (pyEnabled ? 'python' : 'text') + '"><div class="codebar"><span>' + (pyEnabled ? 'Python · reference' : 'Reference') + '</span><div class="codebar-actions"><button type="button" class="copy">Copy</button></div></div><pre><code>' + E(lesson.solution) + '</code></pre></div></details>' +
      '</article>' +
      '<div class="actions"><button type="button" class="primary" id="extCheck">Take knowledge check →</button></div>' +
    '</section>' +

    '<section data-ext-panel="check" hidden>' +
      '<h2>Knowledge check</h2>' +
      '<p class="muted">Answer all three questions correctly to complete this check. Formative checks are separate from verified mastery.</p>' +
      '<form id="extQuiz">' +
        lesson.quiz.map((q, n) =>
          '<fieldset class="extended-question"><legend>' + (n + 1) + '. ' + formatLessonProse(q[0]).replace(/^<p>|<\/p>$/g, '') + '</legend>' +
          q[1].map((o, j) => '<label class="option"><input type="radio" name="e' + n + '" value="' + j + '" required><span>' + formatLessonProse(o).replace(/^<p>|<\/p>$/g, '') + '</span></label>').join('') +
          '<p class="feedback" id="extFeedback' + n + '" aria-live="polite"></p></fieldset>'
        ).join('') +
        '<div class="actions">' +
          '<button class="primary" type="submit">Check answers</button>' +
          '<button class="secondary" type="button" id="extResetQuiz">Try again</button>' +
        '</div>' +
        '<p class="extended-result" id="extResult" role="status">' + (s.score === null ? '' : 'Last attempt: ' + s.score + '/3') + '</p>' +
        '<a id="extNext" class="platform-primary next-lesson" href="' + next + '" ' + (isComplete(s) ? '' : 'hidden') + '>' + nextLabel + '</a>' +
      '</form>' +
    '</section>' +

    '<section data-ext-panel="resources" hidden>' +
      '<h2>Study reference</h2>' +
      '<a class="resource" target="_blank" rel="noopener" href="' + E(lesson.url) + '">Primary documentation &amp; reading ↗<small>' + E(lesson.url) + '</small></a>' +
    '</section>' +

    '<section data-ext-panel="notes" hidden>' +
      '<h2>Personal notes</h2>' +
      '<label for="extNotes" class="attempt-label">LESSON NOTES</label>' +
      '<textarea id="extNotes" maxlength="12000" placeholder="Capture your key takeaways, mental models, or open questions…"></textarea>' +
      '<div class="notes-meta"><span>Synced to your workspace.</span><span id="extNotesCount">0 / 12,000 chars</span></div>' +
      '<div class="actions">' +
        '<button type="button" class="secondary" id="extExportNotes">Export .md</button>' +
        '<button type="button" class="secondary" id="extClearNotes">Clear notes</button>' +
      '</div>' +
    '</section>' +

    '<nav class="extended-nav">' +
      '<a href="' + prev + '">← Previous lesson</a>' +
      '<a href="' + next + '">' + (i === more.length ? 'Curriculum' : 'Next lesson') + ' →</a>' +
    '</nav>';

  enhanceCodeBlocks($('#extendedMain'));
  if (lesson.visualLab) mountVisualLab($('#extVisualLab'), lesson.visualLab);
  updateExtendedSidebar(s);

  $('#extBookmark').addEventListener('click', () => toggleBookmark(i));
  $('#extCoach').addEventListener('click', () => { if (window.openStudyCoach) window.openStudyCoach('chat'); });

  const notesEl = $('#extNotes');
  notesEl.value = typeof s.notes === 'string' ? s.notes : '';
  const updateExtCount = () => metricText('extNotesCount', notesEl.value.length + ' / 12,000 chars');
  updateExtCount();
  notesEl.addEventListener('input', (e) => { s.notes = e.target.value; saveExtra(); updateExtCount(); });
  $('#extExportNotes').addEventListener('click', () => {
    downloadMarkdown('learnai-' + lesson.number.replace(/[^a-z0-9]+/gi, '-') + '-notes.md', 'Lesson ' + lesson.number + ' — ' + lesson.title, s.notes || '');
    toast('Notes exported as Markdown');
  });
  $('#extClearNotes').addEventListener('click', () => {
    if (!s.notes || confirm('Clear your notes for this lesson?')) {
      s.notes = '';
      notesEl.value = '';
      saveExtra();
      updateExtCount();
      toast('Notes cleared');
    }
  });

  const draftEl = $('#extDraft');
  draftEl.value = (typeof s.draft === 'string' && s.draft.length) ? s.draft : starterCode;
  draftEl.addEventListener('input', (e) => { s.draft = e.target.value; saveExtra(); });

  if (pyEnabled) {
    const runBtn = $('#extRunPy');
    const checkBtn = $('#extCheckPy');
    const resetBtn = $('#extResetPy');
    const loadSolBtn = $('#extLoadSol');
    const statusBadge = $('#extPyStatus');
    const consoleEl = $('#extPyConsole');

    const execute = async (withChecks) => {
      runBtn.disabled = true;
      if (checkBtn) checkBtn.disabled = true;
      const res = await runPythonCode(draftEl.value, withChecks ? checks : [], (st) => { statusBadge.textContent = st; });
      runBtn.disabled = false;
      if (checkBtn) checkBtn.disabled = false;
      const passedAll = res.checks.length && res.checks.every((c) => c.passed);
      statusBadge.textContent = withChecks && res.checks.length
        ? (passedAll ? 'All checks passed ✓' : res.checks.filter((c) => c.passed).length + '/' + res.checks.length + ' checks passed')
        : (res.ok ? 'Ran in ' + res.ms + ' ms' : 'Error');
      window.__lastPythonRun = {
        lessonIndex: index,
        ok: Boolean(res.ok),
        stdout: res.stdout || '',
        stderr: res.stderr || '',
        error: res.error || '',
        checks: Array.isArray(res.checks) ? res.checks : [],
        ts: Date.now()
      };
      renderPythonResult(consoleEl, res);
    };

    runBtn.addEventListener('click', () => execute(false));
    if (checkBtn) checkBtn.addEventListener('click', () => execute(true));
    resetBtn.addEventListener('click', () => {
      draftEl.value = starterCode;
      s.draft = starterCode;
      saveExtra();
      consoleEl.hidden = true;
      statusBadge.textContent = 'Reset to starter';
    });
    loadSolBtn.addEventListener('click', () => {
      draftEl.value = lesson.solution;
      s.draft = lesson.solution;
      saveExtra();
      statusBadge.textContent = 'Loaded reference solution';
    });
    attachEditorShortcuts(draftEl, () => execute(checks.length > 0));
  }

  $('#extFinish').addEventListener('click', () => {
    s.read = true;
    saveExtra();
    recordAction(i);
    const cid = catalogLessonId(i);
    if (cid) bgApiSync('/api/progress', 'POST', { action: 'read', lessonId: cid });
    dashboard();
    updateExtendedSidebar(s);
    toast('Reading progress saved');
    extShow('practice');
    $('#extNext').hidden = !isComplete(s);
  });
  $('#extCheck').addEventListener('click', () => extShow('check'));
  document.querySelectorAll('[data-ext-tab]').forEach((b) => b.addEventListener('click', () => extShow(b.dataset.extTab)));

  $('#extQuiz').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const answers = lesson.quiz.map((_, n) => Number(fd.get('e' + n)));
    const graded = await gradeAssessment(i, answers, () => {
      let sc = 0;
      const results = lesson.quiz.map((q, n) => {
        const correct = answers[n] === q[2];
        if (correct) sc++;
        return { correct, explanation: q[3] };
      });
      return { score: sc, results };
    });
    graded.results.forEach((r, n) => {
      const f = $('#extFeedback' + n);
      f.innerHTML = '<strong>' + (r.correct ? 'Correct. ' : 'Review. ') + '</strong>' + formatLessonProse(r.explanation).replace(/^<p>|<\/p>$/g, '');
      f.className = 'feedback ' + (r.correct ? 'good' : 'bad');
    });
    s.score = graded.score;
    if (graded.score === 3) s.passed = true;
    saveExtra();
    scheduleReview(i, graded.score);
    recordAction(i, graded.score);
    dashboard();
    updateExtendedSidebar(s);
    $('#extResult').textContent = graded.score + '/3 · ' + (graded.score === 3
      ? (s.read ? 'Knowledge check passed! Continue below.' : 'Knowledge check passed! Finish reading to mark lesson complete.')
      : 'Review the feedback and try again.') + (graded.verified ? ' (Server verified)' : '');
    $('#extNext').hidden = !isComplete(s);
  });

  $('#extResetQuiz').addEventListener('click', () => {
    $('#extQuiz').reset();
    lesson.quiz.forEach((_, n) => {
      const f = $('#extFeedback' + n);
      if (f) { f.textContent = ''; f.className = 'feedback'; }
    });
    $('#extResult').textContent = '';
  });

  document.querySelectorAll('[data-extended-link]').forEach((a) => a.classList.toggle('active', Number(a.dataset.extendedLink) === i));
  document.querySelectorAll('#extendedOutline [data-outline-module]').forEach((d) => { d.open = Number(d.dataset.outlineModule) === lesson.module; });
  extShow('learn');
}

/* Study Rhythm Chart (Harmonized Mint + Warm Amber) */
let rhythmRange = 7, rhythmSelected = null, rhythmSignature = '';
function rhythmPoints() {
  return Array.from({ length: rhythmRange }, (_, i) => {
    const k = dayAgo(rhythmRange - 1 - i);
    const d = metrics.days[k] || {};
    return { key: k, seconds: num(d.seconds), goal: activeDay(k), completed: Number.isInteger(d.completed) ? Math.max(0, d.completed) : null };
  });
}
function rhythmTime(sec) {
  return sec < 1 ? '0 min' : sec < 60 ? Math.floor(sec) + ' sec' : duration(sec);
}
function renderRhythm() {
  const pts = rhythmPoints();
  const total = pts.reduce((acc, p) => acc + p.seconds, 0);
  metricText('rhythmTotal', rhythmTime(total));
  const signature = rhythmRange + '|' + (rhythmSelected || '') + '|' + pts.map((p) => [p.key, Math.floor(p.seconds), p.goal, p.completed].join(':')).join('|');
  if (signature === rhythmSignature) return;
  rhythmSignature = signature;

  const W = 640, H = 238, left = 46, right = 20, top = 19, bottom = 198, span = W - left - right;
  const maxRaw = Math.max(1, ...pts.map((p) => p.seconds / 60));
  const step = maxRaw <= 5 ? 1 : maxRaw <= 20 ? 5 : maxRaw <= 60 ? 15 : maxRaw <= 120 ? 30 : Math.ceil(maxRaw / 4 / 15) * 15;
  const ceiling = Math.max(step * 4, Math.ceil(maxRaw / step) * step);
  const xy = pts.map((p, i) => ({ x: left + (i * span) / (pts.length - 1), y: bottom - ((p.seconds / 60) / ceiling) * (bottom - top) }));

  let line = 'M' + xy[0].x.toFixed(2) + ' ' + xy[0].y.toFixed(2);
  for (let i = 1; i < xy.length; i++) {
    const a = xy[i - 1], b = xy[i], dx = (b.x - a.x) / 3;
    line += ' C' + (a.x + dx).toFixed(2) + ' ' + a.y.toFixed(2) + ' ' + (b.x - dx).toFixed(2) + ' ' + b.y.toFixed(2) + ' ' + b.x.toFixed(2) + ' ' + b.y.toFixed(2);
  }
  const area = line + ' L' + xy[xy.length - 1].x.toFixed(2) + ' ' + bottom + ' L' + left + ' ' + bottom + ' Z';

  let grid = '';
  for (let j = 0; j <= 4; j++) {
    const value = (ceiling * j) / 4;
    const y = bottom - ((bottom - top) * j) / 4;
    grid += '<line class="chart-grid" x1="' + left + '" y1="' + y + '" x2="' + (W - right) + '" y2="' + y + '"/><text x="' + (left - 10) + '" y="' + (y + 4) + '" text-anchor="end">' + Number(value.toFixed(1)) + '</text>';
  }
  const labelIndices = rhythmRange === 7 ? pts.map((_, i) => i) : [0, Math.round((pts.length - 1) / 4), Math.round((pts.length - 1) / 2), Math.round(((pts.length - 1) * 3) / 4), pts.length - 1];
  const labels = labelIndices.map((i) => {
    const d = new Date(pts[i].key + 'T12:00:00');
    const label = rhythmRange === 7 ? d.toLocaleDateString(undefined, { weekday: 'short' }) : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return '<text x="' + xy[i].x.toFixed(2) + '" y="222" text-anchor="middle">' + escapeHTML(label) + '</text>';
  }).join('');

  const selectedIndex = pts.findIndex((p) => p.key === rhythmSelected);
  const selected = selectedIndex < 0 ? null : pts[selectedIndex];
  const markers = xy.map((p, i) => {
    if (rhythmRange > 7 && !pts[i].goal && i !== selectedIndex) return '';
    return '<circle class="' + (pts[i].goal ? 'goal-marker' : 'chart-marker') + '" cx="' + p.x.toFixed(2) + '" cy="' + p.y.toFixed(2) + '" r="' + (i === selectedIndex ? 4.5 : rhythmRange === 7 ? 3 : 2) + '"/>';
  }).join('');

  const guide = selected
    ? '<line class="selected-guide" x1="' + xy[selectedIndex].x + '" x2="' + xy[selectedIndex].x + '" y1="' + top + '" y2="' + bottom + '"/><circle cx="' + xy[selectedIndex].x + '" cy="' + xy[selectedIndex].y + '" r="6" fill="#13221a" stroke="#b7e9c9" stroke-width="2"/>'
    : '';

  const targets = pts.map((p, i) => {
    const width = span / (pts.length - 1);
    const x = Math.max(left - width / 2, xy[i].x - width / 2);
    return '<rect class="rhythm-target" data-rhythm-day="' + p.key + '" x="' + x.toFixed(2) + '" y="' + top + '" width="' + width.toFixed(2) + '" height="' + (bottom - top + 8) + '" fill="transparent" tabindex="' + (rhythmRange === 7 ? 0 : i === Math.max(0, selectedIndex) ? 0 : -1) + '" role="button" aria-label="' + p.key + ', ' + escapeHTML(rhythmTime(p.seconds)) + (p.goal ? ', streak day' : '') + '"><title>' + p.key + ' · ' + escapeHTML(rhythmTime(p.seconds)) + '</title></rect>';
  }).join('');

  const chart = $('#weekChart');
  const focused = document.activeElement && document.activeElement.getAttribute('data-rhythm-day');
  chart.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="Daily active study time"><defs><linearGradient id="rhythmGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#b7e9c9" stop-opacity=".32"/><stop offset="100%" stop-color="#b7e9c9" stop-opacity=".02"/></linearGradient></defs>' + grid + '<path d="' + area + '" fill="url(#rhythmGradient)"/><path class="chart-line" d="' + line + '"/>' + markers + guide + labels + targets + '</svg>';

  const detail = $('#rhythmDetail');
  if (selected) {
    const d = new Date(selected.key + 'T12:00:00');
    detail.innerHTML = '<b>' + escapeHTML(d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })) + ' · ' + escapeHTML(rhythmTime(selected.seconds)) + '</b>' + (selected.goal ? 'Streak day' : 'No streak activity') + (selected.completed === null ? '' : ' · ' + selected.completed + ' completed');
  } else {
    detail.textContent = 'Tap a day for exact activity';
  }
  if (focused && selected) {
    const el = chart.querySelector('[data-rhythm-day="' + selected.key + '"]');
    if (el) el.focus({ preventScroll: true });
  }
}

document.querySelectorAll('[data-rhythm-range]').forEach((b) => b.addEventListener('click', () => {
  rhythmRange = Number(b.dataset.rhythmRange);
  rhythmSelected = null;
  document.querySelectorAll('[data-rhythm-range]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  renderRhythm();
}));
$('#weekChart').addEventListener('click', (e) => {
  const t = e.target.closest('[data-rhythm-day]');
  if (t) { rhythmSelected = t.dataset.rhythmDay; renderRhythm(); }
});
$('#weekChart').addEventListener('keydown', (e) => {
  const t = e.target.closest('[data-rhythm-day]');
  if (!t) return;
  const pts = rhythmPoints();
  const i = pts.findIndex((p) => p.key === t.dataset.rhythmDay);
  let j = i;
  if (e.key === 'ArrowLeft') j = Math.max(0, i - 1);
  else if (e.key === 'ArrowRight') j = Math.min(pts.length - 1, i + 1);
  else if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  rhythmSelected = pts[j].key;
  renderRhythm();
  const el = $('#weekChart').querySelector('[data-rhythm-day="' + rhythmSelected + '"]');
  if (el) el.focus({ preventScroll: true });
});

function renderAnalytics() {
  const a = attemptTotals(), st = streaks(), states = stats();
  const complete = states.filter(isComplete).length;
  const total = Object.values(metrics.seconds).reduce((acc, n) => acc + num(n), 0);
  const accuracy = a.total ? Math.round((a.correct / a.total) * 100) : null;

  metricText('miniAccuracy', accuracy === null ? '—' : accuracy + '%');
  metricText('miniStreak', st.current + ' day' + (st.current === 1 ? '' : 's'));
  metricText('perfAccuracy', accuracy === null ? '—' : accuracy + '%');
  metricText('perfAccuracyDetail', a.total ? a.correct + ' / ' + a.total + ' answers · ' + a.count + ' attempts' : 'No attempts recorded yet');
  metricText('perfTime', duration(total));
  metricText('perfTimeDetail', total ? 'Total active study time' : 'No active time recorded yet');
  metricText('perfStreak', st.current + ' day' + (st.current === 1 ? '' : 's'));
  metricText('perfBest', 'Best: ' + st.best + ' day' + (st.best === 1 ? '' : 's'));
  metricText('perfCompleted', complete + ' / ' + states.length);
  $('#accuracyBar').style.width = (accuracy || 0) + '%';
  $('#completedBar').style.width = (complete / states.length) * 100 + '%';
  renderDailyGoal();
  renderRhythm();
  renderCourseAnalysis(states);
}

let analysisCourseId = null, analysisSignature = '', analysisOpenModules = new Set();
function hasStudy(s, i) {
  return s.read || Number.isInteger(s.score) || num(metrics.seconds[i]) > 0 || Boolean(metrics.attempts[i]) || Boolean(s.draft) || Boolean(s.notes);
}
function courseTotals(c, states) {
  return c.ids.reduce((a, i) => {
    const s = states[i], q = metrics.attempts[i] || {};
    a.done += isComplete(s) ? 1 : 0;
    a.correct += num(q.correct);
    a.answers += num(q.total);
    a.sec += num(metrics.seconds[i]);
    a.started += hasStudy(s, i) ? 1 : 0;
    return a;
  }, { done: 0, correct: 0, answers: 0, sec: 0, started: 0 });
}

function renderCourseAnalysis(states) {
  const select = $('#analysisCourse'), only = $('#analysisStarted').checked;
  const all = programmeCourses.map((c) => ({ c, t: courseTotals(c, states) }));
  if (!analysisCourseId) {
    let recent;
    try { recent = window.learnAIStore.getItem('learnai-last-lesson'); } catch {}
    const i = recent !== null && recent !== undefined && /^\d+$/.test(recent) ? Number(recent) : 0;
    analysisCourseId = lessonCourse(i < states.length ? i : 0).id;
  }
  const visible = all.filter((x) => !only || x.t.started > 0);
  if (!visible.length) {
    select.innerHTML = '<option value="">No studied courses yet</option>';
    select.disabled = true;
    $('#courseSummary').innerHTML = '';
    $('#moduleBreakdown').innerHTML = '<p class="subtle">Your course breakdown will appear after you start studying. Turn off “Studied only” to inspect all 22 courses.</p>';
    analysisSignature = '';
    return;
  }
  select.disabled = false;
  if (!visible.some((x) => x.c.id === analysisCourseId)) {
    analysisCourseId = visible[0].c.id;
    analysisOpenModules.clear();
  }
  const options = visible.map((x) => '<option value="' + x.c.id + '">' + escapeHTML(x.c.title) + '</option>').join('');
  if (select.innerHTML !== options) select.innerHTML = options;
  select.value = analysisCourseId;

  const entry = all.find((x) => x.c.id === analysisCourseId), c = entry.c, t = entry.t;
  $('#courseSummary').innerHTML =
    '<div class="course-summary-grid">' +
      '<div class="course-stat"><small>Completed</small><strong>' + t.done + ' / ' + c.ids.length + '</strong></div>' +
      '<div class="course-stat"><small>Accuracy</small><strong>' + (t.answers ? Math.round((100 * t.correct) / t.answers) + '%' : '—') + '</strong></div>' +
      '<div class="course-stat"><small>Study time</small><strong>' + escapeHTML(duration(t.sec)) + '</strong></div>' +
    '</div>';

  const showModules = c.modules.map((n) => courseModules[n - 1]).filter((m) => !only || m.ids.some((i) => hasStudy(states[i], i)));
  const sig = JSON.stringify([analysisCourseId, only, showModules.map((m) => [m.number, m.ids.map((i) => [states[i].read, states[i].score, states[i].passed, Math.floor(num(metrics.seconds[i]) / 60), metrics.attempts[i] || null])])]);
  if (sig === analysisSignature) return;
  analysisSignature = sig;

  $('#moduleBreakdown').innerHTML = showModules.map((m) => {
    const done = m.ids.filter((i) => isComplete(states[i])).length;
    const sec = m.ids.reduce((a, i) => a + num(metrics.seconds[i]), 0);
    const finished = metrics.moduleRecords && metrics.moduleRecords[m.number];
    return '<details class="analysis-module" data-analysis-module="' + m.number + '" ' + (analysisOpenModules.has(m.number) ? 'open' : '') + '>' +
      '<summary><div><strong>' + escapeHTML(m.name) + '</strong><div class="metric-rail"><span style="width:' + (done / m.ids.length) * 100 + '%"></span></div></div><small class="analysis-module-score">' + done + ' / ' + m.ids.length + '</small>' + glyph('disclose') + '</summary>' +
      '<div class="analysis-module-body">' +
        '<div class="module-stat-foot"><span>Active: ' + escapeHTML(duration(sec)) + '</span><span>' + (finished ? 'Completed: ' + escapeHTML(duration(finished.seconds)) : 'In progress') + '</span></div>' +
        m.ids.map((i) => {
          const s = states[i], attempt = metrics.attempts[i] || {};
          return '<div class="lesson-stat"><a href="' + lessonLink(i) + '">' + escapeHTML(lessonTitle(i)) + '</a><span class="score">' + (Number.isInteger(s.score) ? s.score + '/3' : '—') + '</span><small>' + (isComplete(s) ? 'Completed' : s.read ? 'Reading complete' : 'Not completed') + (num(attempt.count) ? ' · ' + num(attempt.count) + ' attempt' + (attempt.count === 1 ? '' : 's') : '') + '</small><small class="duration">' + escapeHTML(duration(metrics.seconds[i])) + '</small></div>';
        }).join('') +
      '</div></details>';
  }).join('') || '<p class="subtle">No activity recorded for this course.</p>';

  document.querySelectorAll('[data-analysis-module]').forEach((d) => d.addEventListener('toggle', () => {
    const n = Number(d.dataset.analysisModule);
    if (d.open) analysisOpenModules.add(n); else analysisOpenModules.delete(n);
  }));
}
$('#analysisCourse').addEventListener('change', (e) => { analysisCourseId = e.target.value; analysisOpenModules.clear(); analysisSignature = ''; renderCourseAnalysis(stats()); });
$('#analysisStarted').addEventListener('change', () => { analysisOpenModules.clear(); analysisSignature = ''; renderCourseAnalysis(stats()); });

/* Active Study Time Tracking */
let trackedLesson = null, lastTick = Date.now(), lastInput = Date.now(), pendingEventSec = 0, pendingEventLesson = null;
function emitStudyEvent(lessonIdx, force = false) {
  const whole = Math.min(60, Math.floor(pendingEventSec));
  if (lessonIdx === null || (!force && whole < 10) || whole < 1) return;
  const cid = catalogLessonId(lessonIdx);
  pendingEventSec = Math.max(0, pendingEventSec - whole);
  if (cid) {
    bgApiSync('/api/study-events', 'POST', {
      eventId: newUuidV4(),
      lessonId: cid,
      activeSeconds: whole,
      occurredAt: new Date().toISOString()
    });
  }
}
function flushTime(forceEvent = false) {
  const now = Date.now(), elapsed = Math.max(0, Math.min(15, (now - lastTick) / 1000));
  if (trackedLesson !== null && document.visibilityState === 'visible' && lastTick - lastInput < 120000 && elapsed > 0) {
    metrics.seconds[trackedLesson] = num(metrics.seconds[trackedLesson]) + elapsed;
    const day = dayRecord();
    day.seconds = num(day.seconds) + elapsed;
    writeMetrics();
    if (pendingEventLesson !== trackedLesson) {
      if (pendingEventLesson !== null) emitStudyEvent(pendingEventLesson, true);
      pendingEventLesson = trackedLesson;
      pendingEventSec = 0;
    }
    pendingEventSec += elapsed;
    if (pendingEventSec >= 10 || forceEvent) emitStudyEvent(trackedLesson, forceEvent);
  } else if (forceEvent && pendingEventLesson !== null) {
    emitStudyEvent(pendingEventLesson, true);
  }
  lastTick = now;
}
function setTracking(i) { flushTime(true); trackedLesson = i; lastInput = Date.now(); lastTick = lastInput; }
['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach((ev) => window.addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true }));
document.addEventListener('visibilitychange', () => { lastTick = Date.now(); if (document.visibilityState === 'visible') lastInput = lastTick; });
window.addEventListener('pagehide', flushTime);
setInterval(() => {
  flushTime();
  if (document.body.dataset.view === 'performance' || document.body.dataset.view === 'dashboard') renderAnalytics();
}, 10000);

/* Curriculum Search & Filtering */
let activeDivFilter = 'all';
let activeStatusFilter = 'all';
let allExpanded = false;

function filterCurriculum() {
  const q = ($('#curriculumSearch').value || '').trim().toLowerCase();
  const states = stats();
  let matchedLessons = 0;

  $$('.division').forEach((d, idx) => {
    const divId = String(idx + 1);
    if (activeDivFilter !== 'all' && activeDivFilter !== divId) {
      d.hidden = true;
      return;
    }
    const divTitle = (d.querySelector('.div-title')?.textContent || '').toLowerCase();
    const divMatchesQuery = q && divTitle.includes(q);
    let divHasVisible = false;

    d.querySelectorAll('.course-fold').forEach((c) => {
      const courseTitle = (c.querySelector('summary')?.textContent || '').toLowerCase();
      const courseMatchesQuery = q && courseTitle.includes(q);
      let courseHasVisible = false;

      c.querySelectorAll('.course-module').forEach((m) => {
        let modHasVisible = false;
        m.querySelectorAll('.lesson-entry').forEach((a) => {
          const i = Number(a.dataset.curriculumLesson);
          const s = states[i];
          const done = isComplete(s);
          const bm = isBookmarked(i);
          const due = isReviewDue(i);
          const statusOk = activeStatusFilter === 'all'
            || (activeStatusFilter === 'done' && done)
            || (activeStatusFilter === 'remaining' && !done)
            || (activeStatusFilter === 'review' && due)
            || (activeStatusFilter === 'bookmarked' && bm);
          const textOk = !q || divMatchesQuery || courseMatchesQuery || a.textContent.toLowerCase().includes(q);
          const showEntry = statusOk && textOk;
          a.hidden = !showEntry;
          if (showEntry) { modHasVisible = true; matchedLessons++; }
        });
        m.hidden = !modHasVisible;
        if (modHasVisible) {
          courseHasVisible = true;
          if (q || activeStatusFilter !== 'all') m.open = true;
        }
      });

      c.hidden = !courseHasVisible;
      if (courseHasVisible) {
        divHasVisible = true;
        if (q || activeStatusFilter !== 'all' || activeDivFilter !== 'all') c.open = true;
      }
    });

    d.hidden = !divHasVisible;
    if (divHasVisible && (q || activeDivFilter !== 'all' || activeStatusFilter !== 'all')) d.open = true;
  });

  const filtering = Boolean(q || activeDivFilter !== 'all' || activeStatusFilter !== 'all');
  metricText('searchCount', filtering ? matchedLessons + ' lesson' + (matchedLessons === 1 ? '' : 's') : '');
  $('#noResults').hidden = matchedLessons !== 0;
}

$('#curriculumSearch').addEventListener('input', filterCurriculum);
$$('[data-div-filter]').forEach((b) => b.addEventListener('click', () => {
  activeDivFilter = b.dataset.divFilter;
  $$('[data-div-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  filterCurriculum();
}));
$$('[data-status-filter]').forEach((b) => b.addEventListener('click', () => {
  activeStatusFilter = b.dataset.statusFilter;
  $$('[data-status-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  filterCurriculum();
}));
$('#toggleExpandAll').addEventListener('click', () => {
  allExpanded = !allExpanded;
  $$('#divisionList details').forEach((d) => { d.open = allExpanded; });
  $('#toggleExpandAll').textContent = allExpanded ? 'Collapse all' : 'Expand all';
});

/* Command Palette (Cmd/Ctrl + K) */
const cmdPalette = $('#cmdPalette');
const cmdInput = $('#cmdInput');
const cmdResults = $('#cmdResults');
let cmdSelectedIndex = 0;
let cmdMatches = [];

const cmdAllItems = [
  { href: '#dashboard', num: 'VIEW', title: 'Dashboard', meta: 'Programme overview & daily goal' },
  { href: '#curriculum', num: 'VIEW', title: 'Curriculum', meta: '22 courses · 102 lessons' },
  { href: '#projects', num: 'VIEW', title: 'Guided Division Projects', meta: '5 hands-on milestone projects & checklists' },
  { href: '#sandbox', num: 'VIEW', title: 'Python & NumPy Sandbox', meta: 'Free-form WebAssembly Python playground' },
  { href: '#performance', num: 'VIEW', title: 'Performance Analytics', meta: 'Study rhythm, accuracy & streaks' },
  { href: '#portfolio', num: 'VIEW', title: 'Portfolio & Transcript', meta: 'SVG credential & Markdown dossier export' },
  { href: '#profile', num: 'VIEW', title: 'Profile & Settings', meta: 'Avatar, preferences, backups & sign out' },
  ...Array.from({ length: more.length + 1 }, (_, i) => {
    const c = lessonCourse(i);
    return {
      href: lessonLink(i),
      num: lessonNumber(i),
      title: lessonTitle(i),
      meta: c.title,
      index: i
    };
  })
];

function renderCmdResults() {
  const q = (cmdInput.value || '').trim().toLowerCase();
  const states = stats();
  cmdMatches = cmdAllItems.filter((it) =>
    !q || (it.title + ' ' + it.meta + ' ' + it.num).toLowerCase().includes(q)
  ).slice(0, 18);
  cmdSelectedIndex = Math.min(cmdSelectedIndex, Math.max(0, cmdMatches.length - 1));
  metricText('cmdCount', cmdMatches.length + ' result' + (cmdMatches.length === 1 ? '' : 's'));
  cmdResults.innerHTML = cmdMatches.length
    ? cmdMatches.map((it, idx) => {
        const done = typeof it.index === 'number' && isComplete(states[it.index]);
        return '<button type="button" class="cmd-item' + (idx === cmdSelectedIndex ? ' selected' : '') + '" data-cmd-idx="' + idx + '" role="option">' +
          '<span class="cmd-item-num">' + escapeHTML(it.num) + '</span>' +
          '<span class="cmd-item-title">' + escapeHTML(it.title) + (done ? ' ✓' : '') + '</span>' +
          '<span class="cmd-item-meta">' + escapeHTML(it.meta) + '</span>' +
        '</button>';
      }).join('')
    : '<p class="subtle" style="padding:16px;margin:0;text-align:center">No matching lessons or views.</p>';

  cmdResults.querySelectorAll('[data-cmd-idx]').forEach((b) => {
    b.addEventListener('click', () => {
      const target = cmdMatches[Number(b.dataset.cmdIdx)];
      if (target) { closeCmd(); location.hash = target.href; }
    });
  });
}

function openCmd() {
  cmdPalette.hidden = false;
  cmdInput.value = '';
  cmdSelectedIndex = 0;
  renderCmdResults();
  requestAnimationFrame(() => cmdInput.focus());
}
function closeCmd() {
  cmdPalette.hidden = true;
}

$('#cmdTrigger').addEventListener('click', openCmd);
$('#cmdClose').addEventListener('click', closeCmd);
cmdPalette.addEventListener('click', (e) => { if (e.target === cmdPalette) closeCmd(); });
cmdInput.addEventListener('input', () => { cmdSelectedIndex = 0; renderCmdResults(); });
cmdInput.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); closeCmd(); return; }
  if (e.key === 'ArrowDown') { e.preventDefault(); cmdSelectedIndex = Math.min(cmdMatches.length - 1, cmdSelectedIndex + 1); renderCmdResults(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); cmdSelectedIndex = Math.max(0, cmdSelectedIndex - 1); renderCmdResults(); }
  else if (e.key === 'Enter' && cmdMatches[cmdSelectedIndex]) {
    e.preventDefault();
    const target = cmdMatches[cmdSelectedIndex];
    closeCmd();
    location.hash = target.href;
  }
});

/* Global Keyboard Shortcuts */
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (cmdPalette.hidden) openCmd(); else closeCmd();
    return;
  }
  if (e.key === 'Escape') {
    if (!cmdPalette.hidden) { e.preventDefault(); closeCmd(); return; }
    if (reviewModal && !reviewModal.hidden) { e.preventDefault(); closeReviewDrill(); return; }
    if (window.closeStudyCoach && $('#coachDrawer') && !$('#coachDrawer').hidden) { e.preventDefault(); window.closeStudyCoach(); return; }
    if (window.closeProfileMenu && $('#profileMenu') && !$('#profileMenu').hidden) { e.preventDefault(); window.closeProfileMenu(); return; }
  }
  const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || !cmdPalette.hidden) return;
  if (e.key === '/') {
    e.preventDefault();
    openCmd();
  } else if (e.key === '?' && (currentView === 'lesson' || currentView === 'extended')) {
    e.preventDefault();
    if (window.openStudyCoach) window.openStudyCoach('chat');
  } else if (e.key === ']' && (currentView === 'lesson' || currentView === 'extended')) {
    const cur = currentView === 'lesson' ? 0 : extIndex;
    if (cur < more.length) location.hash = lessonLink(cur + 1);
  } else if (e.key === '[' && currentView === 'extended' && extIndex > 0) {
    location.hash = lessonLink(extIndex - 1);
  }
});

/* Spaced Repetition Review Panel & 5-Question Mixed Review Drill */
function renderReviewPanel() {
  const due = dueReviewIndices();
  const chipsEl = $('#reviewChips');
  if (!chipsEl) return;
  if (due.length) {
    metricText('reviewHeading', due.length + ' lesson' + (due.length === 1 ? '' : 's') + ' due for review');
    metricText('reviewSummary', 'Reinforce concepts you missed or studied earlier before they fade.');
    chipsEl.innerHTML = due.slice(0, 5).map((idx) =>
      '<a class="review-chip" href="' + lessonLink(idx) + '"><small>' + escapeHTML(lessonNumber(idx)) + '</small>' + escapeHTML(lessonTitle(idx)) + '</a>'
    ).join('');
  } else {
    metricText('reviewHeading', 'Daily retention drill');
    metricText('reviewSummary', 'No overdue reviews right now. Run a quick 5-question mixed drill across AI engineering fundamentals.');
    chipsEl.innerHTML = '';
  }
}

const reviewModal = $('#reviewModal');
const reviewBody = $('#reviewBody');
let drillQueue = [];
let drillIdx = 0;
let drillCorrect = 0;

function questionPoolForLesson(idx) {
  if (idx === 0) {
    return questions.map((q) => ({ lessonIdx: 0, stem: q.q, options: q.options, answer: q.answer, why: q.why }));
  }
  const l = more[idx - 1];
  if (!l || !Array.isArray(l.quiz)) return [];
  return l.quiz.map((q) => ({ lessonIdx: idx, stem: q[0], options: q[1], answer: q[2], why: q[3] }));
}

function buildDrillQueue() {
  const due = dueReviewIndices();
  const states = stats();
  const studied = states.map((s, i) => (s.read || s.score !== null ? i : -1)).filter((i) => i >= 0);
  const fallback = [0, 35, 38, 56, 59, 68, 77, 80];
  const sourceIndices = [...new Set([...due, ...studied, ...fallback])];
  const pool = [];
  for (const idx of sourceIndices) {
    const qs = questionPoolForLesson(idx);
    if (qs.length) pool.push(qs[Math.floor(Math.random() * qs.length)]);
    if (pool.length >= 12) break;
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 5);
}

function renderDrillStep() {
  if (drillIdx >= drillQueue.length) {
    metricText('reviewProgressLabel', 'DRILL COMPLETE');
    reviewBody.innerHTML =
      '<p class="review-q-stem">You scored ' + drillCorrect + ' / ' + drillQueue.length + '.</p>' +
      '<p class="muted">' + (drillCorrect === drillQueue.length ? 'Sharp recall across every concept!' : 'Missed topics have been scheduled in your spaced-repetition queue.') + '</p>' +
      '<div class="actions">' +
        '<button type="button" class="primary" id="reviewAgain">Run another drill</button>' +
        '<button type="button" class="secondary" id="reviewDone">Done</button>' +
      '</div>';
    $('#reviewAgain').addEventListener('click', openReviewDrill);
    $('#reviewDone').addEventListener('click', closeReviewDrill);
    dashboard();
    return;
  }
  const fmtDrill = (s) => escapeHTML(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  const item = drillQueue[drillIdx];
  metricText('reviewProgressLabel', 'QUESTION ' + (drillIdx + 1) + ' OF ' + drillQueue.length + ' · ' + lessonNumber(item.lessonIdx));
  reviewBody.innerHTML =
    '<p class="subtle" style="margin:0">' + escapeHTML(lessonTitle(item.lessonIdx)) + '</p>' +
    '<p class="review-q-stem">' + fmtDrill(item.stem) + '</p>' +
    '<div class="review-options">' +
      item.options.map((opt, j) => '<button type="button" class="review-opt" data-drill-opt="' + j + '">' + fmtDrill(opt) + '</button>').join('') +
    '</div>' +
    '<p class="feedback" id="drillFeedback" aria-live="polite"></p>' +
    '<div class="actions"><button type="button" class="primary" id="drillNext" hidden>' + (drillIdx + 1 === drillQueue.length ? 'View summary →' : 'Next question →') + '</button></div>';

  reviewBody.querySelectorAll('[data-drill-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const choice = Number(btn.dataset.drillOpt);
      const ok = choice === item.answer;
      if (ok) drillCorrect++;
      reviewBody.querySelectorAll('[data-drill-opt]').forEach((b) => {
        b.disabled = true;
        const idx = Number(b.dataset.drillOpt);
        if (idx === item.answer) b.classList.add('is-right');
        else if (idx === choice && !ok) b.classList.add('is-wrong');
      });
      const fb = $('#drillFeedback');
      fb.innerHTML = '<strong>' + (ok ? 'Correct. ' : 'Review: ') + '</strong>' + fmtDrill(item.why);
      fb.className = 'feedback ' + (ok ? 'good' : 'bad');
      scheduleReview(item.lessonIdx, ok ? 3 : 1);
      $('#drillNext').hidden = false;
    });
  });
  $('#drillNext').addEventListener('click', () => { drillIdx++; renderDrillStep(); });
}

function openReviewDrill() {
  drillQueue = buildDrillQueue();
  drillIdx = 0;
  drillCorrect = 0;
  reviewModal.hidden = false;
  renderDrillStep();
}
function closeReviewDrill() {
  reviewModal.hidden = true;
}
$('#startReviewDrill').addEventListener('click', openReviewDrill);
$('#reviewClose').addEventListener('click', closeReviewDrill);
reviewModal.addEventListener('click', (e) => { if (e.target === reviewModal) closeReviewDrill(); });

/* Router */
const platformViews = {
  dashboard: $('#dashboardView'),
  curriculum: $('#curriculumView'),
  lesson: $('#lessonView'),
  extended: $('#extendedView'),
  projects: $('#projectsView'),
  sandbox: $('#sandboxView'),
  performance: $('#performanceView'),
  portfolio: $('#portfolioView'),
  profile: $('#profileView')
};
let currentView = '';

function route() {
  if (typeof window.closeProfileMenu === 'function') window.closeProfileMenu();
  const hash = location.hash.slice(1);
  const division = /^division-[1-5]$/.test(hash);
  const extraRoute = /^lesson-\d+$/.test(hash) && Number(hash.slice(7)) >= 2 && Number(hash.slice(7)) <= more.length + 1;
  const anchor = ['objects', 'types', 'assignment', 'mutation'].includes(hash);
  const next = extraRoute ? 'extended' : division ? 'curriculum' : anchor ? 'lesson' : Object.prototype.hasOwnProperty.call(platformViews, hash) ? hash : 'dashboard';
  const changed = next !== currentView;

  setTracking(next === 'lesson' ? 0 : extraRoute ? Number(hash.slice(7)) - 1 : null);
  currentView = next;
  if (next === 'lesson' || extraRoute) {
    try { window.learnAIStore.setItem('learnai-last-lesson', String(next === 'lesson' ? 0 : Number(hash.slice(7)) - 1)); } catch {}
  }

  document.body.dataset.view = next;
  Object.entries(platformViews).forEach(([k, el]) => { el.hidden = k !== next; });
  $$('[data-view-link]').forEach((a) => {
    if (a.dataset.viewLink === (next === 'extended' ? 'lesson' : next)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });

  if (changed) {
    $('#outline').classList.remove('open');
    $('#extendedOutline').classList.remove('open');
    $('#menu').setAttribute('aria-expanded', 'false');
    animateIn(platformViews[next], 'view-enter');
    window.scrollTo(0, 0);
  }
  if (extraRoute) {
    const prevExt = extIndex;
    showExtra(Number(hash.slice(7)) - 1);
    if (!changed && prevExt !== extIndex) animateIn($('#extendedMain'), 'panel-enter');
  }
  if (next === 'performance' || next === 'dashboard') { dashboard(); renderAnalytics(); }
  if (next === 'portfolio') { dashboard(); renderPortfolio(); }
  if (next === 'projects') { renderProjects(); }
  if (next === 'sandbox') { renderSandboxSavedList(); }
  if (next === 'profile') { renderProfileView(); }
  if (division) {
    const divId = hash.slice(-1);
    activeDivFilter = divId;
    activeStatusFilter = 'all';
    $('#curriculumSearch').value = '';
    $$('[data-div-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.divFilter === divId)));
    $$('[data-status-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.statusFilter === 'all')));
    filterCurriculum();
    const target = $$('.division')[Number(divId) - 1];
    if (target) { target.open = true; requestAnimationFrame(() => target.scrollIntoView({ block: 'start' })); }
  }
  if (anchor) {
    show('learn', false);
    requestAnimationFrame(() => {
      const el = document.getElementById(hash);
      if (el) el.scrollIntoView({ block: 'start' });
    });
  }
}

wirePortfolioControls();
wireStudyCoach();
wireSandbox();
wireProfileHub();
updateHeaderProfileBadge(collectPortfolioSummary().learnerName);
window.addEventListener('hashchange', route);
checkModule();
writeMetrics();
route();
render();
dashboard();
renderAnalytics();
