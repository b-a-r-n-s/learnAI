/* Contextual AI Tutor Chat + Zero-Latency Study Coach & Static Python Draft Analyzer */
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

function summarizeLastPythonRun(lessonIndex) {
  const run = window.__lastPythonRun;
  if (!run || run.lessonIndex !== lessonIndex) return '';
  const parts = [];
  if (run.error) parts.push('Runtime error:\n' + run.error.slice(0, 800));
  if (run.stdout) parts.push('Stdout:\n' + run.stdout.slice(0, 400));
  if (run.checks && run.checks.length) {
    const lines = run.checks.map((c) => `${c.passed ? 'PASS' : 'FAIL'}: ${c.label}${c.passed ? '' : ' (' + c.detail + ')'}`);
    parts.push('Checks:\n' + lines.join('\n'));
  }
  return parts.join('\n\n');
}

function renderTutorMarkdown(text) {
  const raw = String(text || '');
  const segments = raw.split(/(```[\s\S]*?```)/g);
  return segments.map((seg) => {
    if (seg.startsWith('```') && seg.endsWith('```')) {
      const inner = seg.slice(3, -3).replace(/^[a-zA-Z0-9_-]*\n/, '');
      return '<pre class="tutor-code"><code>' + escapeHTML(inner.trimEnd()) + '</code></pre>';
    }
    const blocks = seg.trim().split(/\n{2,}/);
    return blocks.map((block) => {
      const lines = block.split('\n');
      const isList = lines.length > 0 && lines.every((ln) => /^\s*[-*•]\s+/.test(ln));
      const fmtInline = (s) => escapeHTML(s)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      if (isList) {
        return '<ul>' + lines.map((ln) => '<li>' + fmtInline(ln.replace(/^\s*[-*•]\s+/, '')) + '</li>').join('') + '</ul>';
      }
      return '<p>' + lines.map(fmtInline).join('<br>') + '</p>';
    }).join('');
  }).join('');
}

function analyzePythonDraft(code, checks) {
  const src = String(code || '');
  const trimmed = src.trim();
  const findings = [];

  if (!trimmed) {
    findings.push({ tone: 'warn', msg: 'Your editor is currently empty. Start by writing the core variables or function signature from the prompt.' });
    return findings;
  }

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

  const threads = new Map();
  let activeMode = 'chat';
  let includeCodeContext = true;
  let sending = false;

  function getThread(lessonIndex) {
    if (!threads.has(lessonIndex)) threads.set(lessonIndex, []);
    return threads.get(lessonIndex);
  }

  function renderChatView(ctx) {
    const thread = getThread(ctx.index);
    const hasRun = Boolean(summarizeLastPythonRun(ctx.index));
    const ctxTags = ['Lesson ' + ctx.number];
    if (includeCodeContext && ctx.pyEnabled) ctxTags.push('Python draft');
    if (includeCodeContext && hasRun) ctxTags.push('Latest run');

    const quickPrompts = ctx.pyEnabled
      ? [
          { label: 'Explain simply', text: 'Explain the core concept of this lesson simply with a concrete intuition.' },
          { label: 'Debug my code', text: 'Look at my current Python draft and latest run output. What am I missing or getting wrong?' },
          { label: 'Give me a hint', text: 'Give me a small hint for the practice exercise without giving away the full code.' },
          { label: 'Real-world use', text: 'Where does this concept show up in real production AI systems?' }
        ]
      : [
          { label: 'Explain simply', text: 'Explain the core concept of this lesson simply with a concrete example.' },
          { label: 'Trade-offs', text: 'What are the key engineering trade-offs I should watch out for here?' },
          { label: 'Interview question', text: 'Quiz me with one realistic AI engineering interview question on this topic.' },
          { label: 'Real-world use', text: 'How do production AI teams apply this in practice?' }
        ];

    const msgsHtml = thread.length
      ? thread.map((m) => {
          if (m.role === 'user') {
            return '<div class="tutor-msg user"><div class="tutor-bubble">' + escapeHTML(m.content).replace(/\n/g, '<br>') + '</div></div>';
          }
          if (m.role === 'notice') {
            return '<div class="tutor-msg notice"><div class="tutor-bubble">' +
              '<p>' + escapeHTML(m.content) + '</p>' +
              '<div class="tutor-notice-actions">' +
                '<button type="button" class="tutor-mini-btn" data-switch-coach="mental">Open Mental model</button>' +
                '<button type="button" class="tutor-mini-btn" data-switch-coach="analyze">Analyze draft offline</button>' +
              '</div></div></div>';
          }
          return '<div class="tutor-msg assistant"><div class="tutor-bubble">' +
            renderTutorMarkdown(m.content) +
            (m.meta ? '<div class="tutor-meta">' + escapeHTML(m.meta) + '</div>' : '') +
            '</div></div>';
        }).join('')
      : '<div class="tutor-empty">' +
          '<div class="eyebrow">CONTEXT-AWARE AI TUTOR</div>' +
          '<p>Ask anything about <strong>' + escapeHTML(ctx.title) + '</strong> — concepts, math intuition, edge cases, or help debugging your Python lab.</p>' +
          '<div class="tutor-chips">' +
            quickPrompts.map((q) => '<button type="button" class="tutor-chip" data-tutor-prompt="' + escapeHTML(q.text) + '">' + escapeHTML(q.label) + '</button>').join('') +
          '</div>' +
        '</div>';

    const typingHtml = sending
      ? '<div class="tutor-msg assistant"><div class="tutor-bubble tutor-typing" aria-label="AI Tutor is thinking"><span></span><span></span><span></span></div></div>'
      : '';

    out.innerHTML =
      '<div class="tutor-shell">' +
        '<div class="tutor-ctx-bar">' +
          '<div class="tutor-ctx-pills">' +
            '<span class="tutor-ctx-dot" aria-hidden="true"></span>' +
            '<span>Reading: ' + escapeHTML(ctxTags.join(' · ')) + '</span>' +
          '</div>' +
          '<div class="tutor-ctx-controls">' +
            (ctx.pyEnabled
              ? '<label class="tutor-toggle"><input type="checkbox" id="tutorShareCode"' + (includeCodeContext ? ' checked' : '') + '><span>Share code</span></label>'
              : '') +
            (thread.length ? '<button type="button" class="tutor-clear-btn" id="tutorClear">Clear</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="tutor-messages" id="tutorMessages">' + msgsHtml + typingHtml + '</div>' +
        '<form class="tutor-composer" id="tutorForm">' +
          '<textarea id="tutorInput" rows="2" maxlength="1800" placeholder="Ask a question about this lesson or your code…" aria-label="Ask the AI Tutor"></textarea>' +
          '<button type="submit" id="tutorSend" class="primary tutor-send"' + (sending ? ' disabled' : '') + '>' + (sending ? 'Thinking…' : 'Send') + '</button>' +
        '</form>' +
      '</div>';

    const msgBox = $('#tutorMessages');
    if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

    const shareToggle = $('#tutorShareCode');
    if (shareToggle) {
      shareToggle.addEventListener('change', () => {
        includeCodeContext = shareToggle.checked;
        renderChatView(ctx);
      });
    }

    const clearBtn = $('#tutorClear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        threads.set(ctx.index, []);
        renderChatView(ctx);
      });
    }

    out.querySelectorAll('[data-tutor-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => sendTutorQuestion(ctx, btn.dataset.tutorPrompt));
    });
    out.querySelectorAll('[data-switch-coach]').forEach((btn) => {
      btn.addEventListener('click', () => renderCoach(btn.dataset.switchCoach));
    });

    const input = $('#tutorInput');
    const form = $('#tutorForm');
    if (input && form) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          form.requestSubmit();
        }
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text || sending) return;
        sendTutorQuestion(ctx, text);
      });
    }
  }

  async function sendTutorQuestion(ctx, promptText) {
    if (sending) return;
    const text = String(promptText || '').trim();
    if (!text) return;

    const thread = getThread(ctx.index);
    thread.push({ role: 'user', content: text });
    sending = true;
    renderChatView(ctx);

    const apiMessages = thread
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content }));

    const contextPayload = {
      lessonNumber: ctx.number,
      lessonTitle: ctx.title,
      lessonIntro: ctx.intro,
      exercise: ctx.exercise,
      code: includeCodeContext && ctx.pyEnabled ? ctx.getDraft() : '',
      lastRun: includeCodeContext ? summarizeLastPythonRun(ctx.index) : ''
    };

    try {
      if (!window.learnAICloud || typeof window.learnAICloud.request !== 'function') {
        throw Object.assign(new Error('Sign in with your LearnAI account to use the live AI Tutor. Offline coaching tabs are available anytime.'), { status: 401 });
      }
      const data = await window.learnAICloud.request('/api/tutor', 'POST', {
        messages: apiMessages,
        context: contextPayload
      });
      const reply = data && typeof data.reply === 'string' ? data.reply.trim() : '';
      if (!reply) throw new Error('Received an empty response from the AI Tutor.');
      const meta = data.model ? `Powered by ${data.model}` : '';
      thread.push({ role: 'assistant', content: reply, meta });
    } catch (e) {
      const message = (e && e.message) ? e.message : 'Could not reach the AI Tutor right now. Try again shortly or use the offline Study Coach tabs.';
      thread.push({ role: 'notice', content: message });
    } finally {
      sending = false;
      if (activeMode === 'chat' && !drawer.hidden) {
        const latest = activeLessonContext();
        if (latest && latest.index === ctx.index) {
          renderChatView(latest);
          const input = $('#tutorInput');
          if (input) input.focus();
        }
      }
    }
  }

  function renderCoach(mode) {
    const ctx = activeLessonContext();
    if (!ctx) return;
    activeMode = mode;
    metricText('coachLessonBadge', ctx.number + ' · ' + ctx.title);
    drawer.querySelectorAll('[data-coach-mode]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.coachMode === mode));
    });

    if (mode === 'chat') {
      renderChatView(ctx);
      return;
    }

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

  function openCoach(defaultMode = 'chat', initialPrompt = '') {
    const ctx = activeLessonContext();
    if (!ctx) return;
    drawer.hidden = false;
    renderCoach(defaultMode);
    if (defaultMode === 'chat') {
      if (initialPrompt) {
        sendTutorQuestion(ctx, initialPrompt);
      } else {
        const input = $('#tutorInput');
        if (input) setTimeout(() => input.focus(), 60);
      }
    }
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
