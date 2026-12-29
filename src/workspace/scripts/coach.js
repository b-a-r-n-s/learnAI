/* Contextual Zero-Latency Study Coach & Static Python Draft Analyzer */
function activeLessonContext() {
  if (currentView === 'lesson') {
    return {
      index: 0,
      number: '1.1',
      title: 'Variables, objects and data types',
      intro: 'Distinguish a variable name from the object it references, inspect types with type(), and predict rebinding vs shared mutation.',
      sections: [
        ['Names and objects', 'Assignment with = binds a name to an object rather than copying it.'],
        ['Choosing the right type', 'Keep int, float, str, bool, and None distinct—especially 0 vs None and "10" vs 10.'],
        ['Mutable vs immutable', 'Rebinding changes a name; mutating a list (.append) changes the shared object in place.']
      ],
      exercise: 'Create typed model metadata variables, trace name rebinding, and copy a scores list with .copy() before appending.',
      hint: 'Use type() to inspect objects and scores.copy() before mutating so backup stays independent.',
      pitfalls: [
        'Using quotes around numbers or booleans ("25" or "False").',
        'Confusing missing values (None) with zero (0).',
        'Assuming backup = scores copies a list instead of aliasing it.'
      ],
      checks: L1_LABS[0].checks,
      pyEnabled: true,
      getDraft: () => ($('#attempt0') && $('#attempt0').value) || ''
    };
  }
  if (currentView === 'extended' && extIndex > 0 && more[extIndex - 1]) {
    const l = more[extIndex - 1];
    return {
      index: extIndex,
      number: l.number,
      title: l.title,
      intro: l.intro,
      sections: l.sections || [],
      exercise: l.exercise,
      hint: l.hint,
      pitfalls: l.pitfalls || [],
      checks: Array.isArray(l.checks) ? l.checks : [],
      pyEnabled: isPythonLesson(extIndex),
      getDraft: () => ($('#extDraft') && $('#extDraft').value) || ''
    };
  }
  return null;
}

function analyzePythonDraft(code, checks) {
  const src = String(code || '');
  const trimmed = src.trim();
  const findings = [];

  if (!trimmed) {
    findings.push({ tone: 'warn', msg: 'Your editor is currently empty. Start by writing the core variables or function signature from the prompt.' });
    return findings;
  }

  // Check balanced delimiters
  const pairs = [['(', ')'], ['[', ']'], ['{', '}']];
  for (const [open, close] of pairs) {
    const opens = (src.match(new RegExp('\\' + open, 'g')) || []).length;
    const closes = (src.match(new RegExp('\\' + close, 'g')) || []).length;
    if (opens !== closes) {
      findings.push({ tone: 'bad', msg: `Unbalanced ${open}${close}: found ${opens} "${open}" and ${closes} "${close}".` });
    }
  }

  if (/\bpass\b/.test(src) && /\bdef\s+\w+/.test(src)) {
    findings.push({ tone: 'warn', msg: 'Placeholder `pass` detected inside a function definition—replace it with your implementation and a `return` statement.' });
  }
  if (/[!=]=\s*None\b|\bNone\s*[!=]=/.test(src)) {
    findings.push({ tone: 'warn', msg: 'Prefer `is None` / `is not None` instead of `== None` / `!= None` (PEP 8 identity check).' });
  }
  if (/^\s*[a-zA-Z_]\w*\s*=\s*$/m.test(src)) {
    findings.push({ tone: 'bad', msg: 'Incomplete assignment line (ends with `=`). Fill in the right-hand expression before running.' });
  }
  if (/\bdef\s+\w+\([^)]*\):/.test(src) && !/\breturn\b|\byield\b/.test(src)) {
    findings.push({ tone: 'warn', msg: 'Your function has no `return` statement—it will implicitly return `None`.' });
  }

  // Infer expected identifiers mentioned in automated checks (without revealing check code!)
  if (Array.isArray(checks) && checks.length) {
    const missing = [];
    for (const c of checks) {
      const m = String(c.label || '').match(/^([a-zA-Z_][a-zA-Z0-9_]*)\b/);
      if (m && !['Handles', 'Includes', 'Rejects', 'Finds', 'Returns', 'Valid', 'Empty', 'Default', 'Custom', 'Stores', 'Instances', 'Pipeline', 'Dataclass', 'Parsed', 'Outputs', 'Lower', 'Centered', 'All'].includes(m[1])) {
        const ident = m[1];
        if (!new RegExp('\\b' + ident + '\\b').test(src)) missing.push(ident);
      }
    }
    if (missing.length) {
      findings.push({ tone: 'warn', msg: 'Checks expect identifier(s): ' + [...new Set(missing)].map((x) => '`' + x + '`').join(', ') + '.' });
    }
  }

  if (!findings.length) {
    findings.push({ tone: 'good', msg: 'Syntax structure looks clean! Click ▶ Run or ✓ Check (⌘↵) in the Practice tab to execute and verify against the assertions.' });
  }
  return findings;
}

function wireStudyCoach() {
  const drawer = $('#coachDrawer');
  const out = $('#coachOutput');
  if (!drawer || !out) return;

  function renderCoach(mode) {
    const ctx = activeLessonContext();
    if (!ctx) return;
    metricText('coachLessonBadge', ctx.number + ' · ' + ctx.title);
    drawer.querySelectorAll('[data-coach-mode]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.coachMode === mode));
    });

    const E = (txt) => escapeHTML(txt).replace(/`([^`]+)`/g, '<code>$1</code>');
    if (mode === 'mental') {
      out.innerHTML =
        '<div class="coach-card">' +
          '<div class="eyebrow">CORE MENTAL MODEL</div>' +
          '<p>' + E(ctx.intro) + '</p>' +
          '<ul>' + ctx.sections.map((s) => '<li><strong>' + E(s[0]) + ':</strong> ' + E(s[1]) + '</li>').join('') + '</ul>' +
        '</div>';
    } else if (mode === 'guide') {
      out.innerHTML =
        '<div class="coach-card">' +
          '<div class="eyebrow">PRACTICE GUIDE</div>' +
          '<p><strong>Goal:</strong> ' + E(ctx.exercise) + '</p>' +
          '<p class="coach-hint"><strong>Targeted hint:</strong> ' + E(ctx.hint) + '</p>' +
          (ctx.checks.length
            ? '<div class="eyebrow" style="margin-top:12px">WHAT AUTOMATED CHECKS VERIFY</div><ul>' +
                ctx.checks.map((c) => '<li>' + E(c.label) + '</li>').join('') +
              '</ul>'
            : '<p class="muted">Tip: State your assumptions, edge cases, and trade-offs explicitly before comparing with the reference solution.</p>') +
        '</div>';
    } else if (mode === 'analyze') {
      if (!ctx.pyEnabled) {
        out.innerHTML =
          '<div class="coach-card">' +
            '<div class="eyebrow">DESIGN SELF-REVIEW RUBRIC</div>' +
            '<p>This is an architecture/systems exercise. Check your draft against these 4 engineering criteria:</p>' +
            '<ul>' +
              '<li><strong>Clear contract:</strong> Are inputs, outputs, and error states explicit?</li>' +
              '<li><strong>Failure modes:</strong> What happens on malformed data, timeouts, or duplicates?</li>' +
              '<li><strong>Verification:</strong> How would you test or measure correctness quantitatively?</li>' +
              '<li><strong>Trade-offs:</strong> Why this design over the simplest baseline?</li>' +
            '</ul>' +
          '</div>';
        return;
      }
      const findings = analyzePythonDraft(ctx.getDraft(), ctx.checks);
      out.innerHTML =
        '<div class="coach-card">' +
          '<div class="eyebrow">STATIC DRAFT ANALYSIS</div>' +
          '<div class="coach-findings">' +
            findings.map((f) => '<div class="coach-finding ' + f.tone + '">' + E(f.msg) + '</div>').join('') +
          '</div>' +
        '</div>';
    } else if (mode === 'pitfalls') {
      out.innerHTML =
        '<div class="coach-card">' +
          '<div class="eyebrow">PITFALLS &amp; EDGE CASES</div>' +
          (ctx.pitfalls.length
            ? '<ul>' + ctx.pitfalls.map((p) => '<li>' + E(p) + '</li>').join('') + '</ul>'
            : '<p>Test empty inputs, boundary values (0, 1, None), and unexpected types.</p>') +
          '<p class="muted" style="margin-top:10px">Before taking the knowledge check, verify you can explain <em>why</em> the worked example behaves as it does without peeking.</p>' +
        '</div>';
    }
  }

  function openCoach(defaultMode = 'mental') {
    if (!activeLessonContext()) return;
    drawer.hidden = false;
    renderCoach(defaultMode);
  }
  function closeCoach() {
    drawer.hidden = true;
  }

  window.openStudyCoach = openCoach;
  window.closeStudyCoach = closeCoach;

  $('#coachClose').addEventListener('click', closeCoach);
  drawer.addEventListener('click', (e) => { if (e.target === drawer) closeCoach(); });
  drawer.querySelectorAll('[data-coach-mode]').forEach((b) => {
    b.addEventListener('click', () => renderCoach(b.dataset.coachMode));
  });
}
