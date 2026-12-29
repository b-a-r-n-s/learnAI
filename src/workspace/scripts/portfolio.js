/* Engineering Portfolio, Live SVG Transcript Card & Markdown Dossier Export */
function buildTranscriptSvg(summary) {
  const name = escapeHTML(summary.learnerName || 'AI Engineer');
  const dateStr = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const divRows = summary.divisions.map((d, idx) => {
    const y = 264 + idx * 34;
    const barW = Math.round((d.pct / 100) * 230);
    return (
      '<text x="56" y="' + y + '" fill="#98aba0" font-size="12" font-family="monospace">0' + (idx + 1) + '</text>' +
      '<text x="86" y="' + y + '" fill="#edf3ee" font-size="13" font-family="system-ui,sans-serif">' + escapeHTML(d.name) + '</text>' +
      '<rect x="520" y="' + (y - 10) + '" width="230" height="8" rx="4" fill="#24352b"/>' +
      '<rect x="520" y="' + (y - 10) + '" width="' + Math.max(barW, d.done ? 6 : 0) + '" height="8" rx="4" fill="#b7e9c9"/>' +
      '<text x="824" y="' + y + '" fill="#b7e9c9" font-size="12" font-family="monospace" text-anchor="end">' + d.done + '/' + d.total + ' (' + d.pct + '%)</text>'
    );
  }).join('');

  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 500" role="img" aria-label="learnAI Engineering Learning Transcript">' +
      '<defs>' +
        '<radialGradient id="certGlow" cx="85%" cy="15%" r="65%">' +
          '<stop offset="0%" stop-color="#274233" stop-opacity="0.7"/>' +
          '<stop offset="100%" stop-color="#0d1411" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<rect width="880" height="500" rx="18" fill="#0d1411"/>' +
      '<rect width="880" height="500" rx="18" fill="url(#certGlow)"/>' +
      '<rect x="14" y="14" width="852" height="472" rx="12" fill="none" stroke="#2d4437" stroke-width="1.5"/>' +
      '<rect x="56" y="44" width="38" height="38" rx="9" fill="#172c20" stroke="#3c5a49"/>' +
      '<text x="75" y="69" fill="#b7e9c9" font-size="17" font-family="monospace" font-weight="600" text-anchor="middle">[·]</text>' +
      '<text x="108" y="62" fill="#edf3ee" font-size="19" font-family="system-ui,sans-serif" font-weight="700">learnAI</text>' +
      '<text x="108" y="79" fill="#98aba0" font-size="11" font-family="monospace">AI ENGINEERING PROGRAMME TRANSCRIPT</text>' +
      '<text x="824" y="64" fill="#98aba0" font-size="11.5" font-family="monospace" text-anchor="end">ISSUED ' + escapeHTML(dateStr.toUpperCase()) + '</text>' +
      '<text x="56" y="132" fill="#98aba0" font-size="11" font-family="monospace" letter-spacing="1.4">LEARNER RECORD</text>' +
      '<text x="56" y="168" fill="#edf3ee" font-size="32" font-family="system-ui,sans-serif" font-weight="700">' + name + '</text>' +
      '<g font-family="monospace">' +
        '<rect x="56" y="188" width="180" height="48" rx="8" fill="#132018" stroke="#25362c"/>' +
        '<text x="70" y="206" fill="#98aba0" font-size="10">LESSONS COMPLETED</text>' +
        '<text x="70" y="226" fill="#b7e9c9" font-size="16" font-weight="600">' + summary.completed + ' / ' + summary.total + '</text>' +
        '<rect x="248" y="188" width="180" height="48" rx="8" fill="#132018" stroke="#25362c"/>' +
        '<text x="262" y="206" fill="#98aba0" font-size="10">COURSES FINISHED</text>' +
        '<text x="262" y="226" fill="#edf3ee" font-size="16" font-weight="600">' + summary.coursesDone + ' / 22</text>' +
        '<rect x="440" y="188" width="180" height="48" rx="8" fill="#132018" stroke="#25362c"/>' +
        '<text x="454" y="206" fill="#98aba0" font-size="10">QUIZ ACCURACY</text>' +
        '<text x="454" y="226" fill="#e6c27a" font-size="16" font-weight="600">' + escapeHTML(summary.accuracyLabel) + '</text>' +
        '<rect x="632" y="188" width="192" height="48" rx="8" fill="#132018" stroke="#25362c"/>' +
        '<text x="646" y="206" fill="#98aba0" font-size="10">ACTIVE STUDY TIME</text>' +
        '<text x="646" y="226" fill="#79cbd6" font-size="16" font-weight="600">' + escapeHTML(summary.timeLabel) + '</text>' +
      '</g>' +
      divRows +
      '<line x1="56" y1="436" x2="824" y2="436" stroke="#24352b"/>' +
      '<text x="56" y="460" fill="#6c8074" font-size="10.5" font-family="monospace">Self-paced curriculum record. Verified mastery requires independent project &amp; code review.</text>' +
      '<text x="824" y="460" fill="#b7e9c9" font-size="10.5" font-family="monospace" text-anchor="end">learnaiworkspace.vercel.app</text>' +
    '</svg>'
  );
}

function collectPortfolioSummary() {
  const states = stats();
  const a = attemptTotals();
  const totalSec = Object.values(metrics.seconds).reduce((acc, n) => acc + num(n), 0);
  const completed = states.filter(isComplete).length;
  const accuracyLabel = a.total ? Math.round((a.correct / a.total) * 100) + '%' : '—';
  const timeLabel = duration(totalSec);

  const divisions = divisionNames.map((name, idx) => {
    const divId = idx + 1;
    const ids = programmeCourses.filter((c) => c.division === divId).flatMap((c) => c.ids);
    const done = ids.filter((id) => isComplete(states[id])).length;
    return { id: divId, name, done, total: ids.length, pct: ids.length ? Math.round((done / ids.length) * 100) : 0 };
  });

  const courses = programmeCourses.map((c) => {
    const t = courseTotals(c, states);
    return {
      id: c.id,
      division: c.division,
      title: c.title,
      done: t.done,
      total: c.ids.length,
      firstHref: lessonLink(c.ids[0]),
      accuracy: t.answers ? Math.round((t.correct / t.answers) * 100) + '%' : '—',
      time: duration(t.sec)
    };
  });

  const coursesDone = courses.filter((c) => c.done === c.total).length;
  const notesCount = states.filter((s) => typeof s.notes === 'string' && s.notes.trim().length > 0).length;
  const draftsCount = (Object.values(state.attempts || {}).some((v) => v && v.trim()) ? 1 : 0) +
    more.filter((_, idx) => {
      const d = moreState(idx + 1).draft;
      return typeof d === 'string' && d.trim().length > 0;
    }).length;

  const learnerName = (typeof metrics.displayName === 'string' && metrics.displayName.trim())
    ? metrics.displayName.trim()
    : (window.learnAICloud && window.learnAICloud.userName) || 'AI Engineer';

  return {
    learnerName,
    completed,
    total: states.length,
    coursesDone,
    accuracyLabel,
    timeLabel,
    notesCount,
    draftsCount,
    divisions,
    courses,
    states
  };
}

function buildPortfolioMarkdown(summary) {
  const lines = [
    '# learnAI — AI Engineering Learning Portfolio',
    '',
    `- **Learner:** ${summary.learnerName}`,
    `- **Exported:** ${new Date().toISOString().slice(0, 10)}`,
    `- **Lessons Completed:** ${summary.completed} / ${summary.total}`,
    `- **Courses Finished:** ${summary.coursesDone} / 22`,
    `- **Quiz Accuracy:** ${summary.accuracyLabel}`,
    `- **Active Study Time:** ${summary.timeLabel}`,
    `- **Saved Notes / Practice Drafts:** ${summary.notesCount} notes · ${summary.draftsCount} lab drafts`,
    '',
    '> _Note: This dossier compiles self-paced curriculum progress, personal engineering notes, and practice drafts. Independent code review and deployed projects remain the gold standard for verified mastery._',
    '',
    '## Division Summary',
    '',
    '| Division | Completed | Progress |',
    '| --- | ---: | ---: |',
    ...summary.divisions.map((d) => `| 0${d.id} · ${d.name} | ${d.done} / ${d.total} | ${d.pct}% |`),
    '',
    '## Course Transcript',
    '',
    '| Course | Completed | Accuracy | Active Time |',
    '| --- | ---: | ---: | ---: |',
    ...summary.courses.map((c) => `| ${c.id} · ${c.title} | ${c.done} / ${c.total} | ${c.accuracy} | ${c.time} |`)
  ];

  if (typeof DIVISION_PROJECTS !== 'undefined' && typeof getProjectState === 'function') {
    lines.push('', '## Guided Division Mini-Projects', '', '| Project | Criteria Verified | Artifact Link |', '| --- | ---: | --- |');
    for (const p of DIVISION_PROJECTS) {
      const st = getProjectState(p.id);
      const done = p.criteria.filter((_, idx) => st.checks.includes(idx)).length;
      const link = st.repoUrl ? `[Repository / Demo](${st.repoUrl})` : '—';
      lines.push(`| ${p.code} · ${p.title} | ${done} / ${p.criteria.length} | ${link} |`);
    }
  }

  const savedNotes = [];
  summary.states.forEach((s, i) => {
    if (typeof s.notes === 'string' && s.notes.trim()) {
      savedNotes.push(`### ${lessonNumber(i)} — ${lessonTitle(i)}\n\n${s.notes.trim()}`);
    }
  });
  if (savedNotes.length) {
    lines.push('', '## Personal Engineering Notes', '', ...savedNotes);
  }

  const savedDrafts = [];
  Object.entries(state.attempts || {}).forEach(([exIdx, code]) => {
    if (typeof code === 'string' && code.trim()) {
      savedDrafts.push(`### 1.1 — Exercise ${Number(exIdx) + 1}\n\n\`\`\`python\n${code.trim()}\n\`\`\``);
    }
  });
  more.forEach((l, idx) => {
    const s = moreState(idx + 1);
    if (typeof s.draft === 'string' && s.draft.trim()) {
      const lang = (l.kind === 'Python' || l.runnable) ? 'python' : 'text';
      savedDrafts.push(`### ${l.number} — ${l.title}\n\n\`\`\`${lang}\n${s.draft.trim()}\n\`\`\``);
    }
  });
  if (savedDrafts.length) {
    lines.push('', '## Saved Lab Drafts & Solutions', '', ...savedDrafts);
  }

  return lines.join('\n') + '\n';
}

function updateHeaderProfileBadge(name) {
  const av = $('#memberAvatar');
  const lbl = $('#memberAccountLabel');
  if (!av) return;
  const clean = typeof name === 'string' ? name.trim() : '';
  if (clean && clean !== 'AI Engineer') {
    const parts = clean.split(/\s+/).filter(Boolean);
    const initials = (parts.length >= 2 ? parts[0][0] + parts[parts.length - 1][0] : clean.slice(0, 2)).toUpperCase();
    av.textContent = initials;
    if (lbl) lbl.textContent = parts[0].slice(0, 14);
  } else {
    av.innerHTML = '<svg class="ui-icon" viewBox="0 0 24 24"><use href="#lai-user"></use></svg>';
    if (lbl) lbl.textContent = 'Account';
  }
}

function renderPortfolio() {
  const summary = collectPortfolioSummary();
  updateHeaderProfileBadge(summary.learnerName);
  const nameInput = $('#portfolioName');
  if (nameInput && document.activeElement !== nameInput) {
    nameInput.value = summary.learnerName;
  }
  const svgWrap = $('#portfolioCardPreview');
  if (svgWrap) svgWrap.innerHTML = buildTranscriptSvg(summary);

  metricText('portCompleted', summary.completed + ' / ' + summary.total);
  metricText('portCourses', summary.coursesDone + ' / 22');
  metricText('portNotes', String(summary.notesCount));
  metricText('portDrafts', String(summary.draftsCount));

  const tableBody = $('#portfolioTableBody');
  if (tableBody) {
    tableBody.innerHTML = summary.courses.map((c) =>
      '<tr>' +
        '<td><a href="' + c.firstHref + '"><code>' + escapeHTML(c.id) + '</code> ' + escapeHTML(c.title) + '</a></td>' +
        '<td>' + c.done + ' / ' + c.total + '</td>' +
        '<td>' + escapeHTML(c.accuracy) + '</td>' +
        '<td>' + escapeHTML(c.time) + '</td>' +
      '</tr>'
    ).join('');
  }
}

function wirePortfolioControls() {
  const nameInput = $('#portfolioName');
  if (nameInput) {
    nameInput.addEventListener('input', (e) => {
      metrics.displayName = e.target.value.slice(0, 80);
      writeMetrics();
      const summary = collectPortfolioSummary();
      updateHeaderProfileBadge(summary.learnerName);
      const svgWrap = $('#portfolioCardPreview');
      if (svgWrap) svgWrap.innerHTML = buildTranscriptSvg(summary);
    });
    nameInput.addEventListener('change', () => {
      if (typeof bgApiSync === 'function' && metrics.displayName && metrics.displayName.trim()) {
        bgApiSync('/api/me', 'PATCH', { displayName: metrics.displayName.trim() });
      }
    });
  }

  const dlSvg = $('#downloadTranscriptSvg');
  if (dlSvg) {
    dlSvg.addEventListener('click', () => {
      const svg = buildTranscriptSvg(collectPortfolioSummary());
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u;
      a.download = 'learnai-transcript.svg';
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 1000);
      toast('Transcript SVG downloaded');
    });
  }

  const dlMd = $('#downloadPortfolioMd');
  if (dlMd) {
    dlMd.addEventListener('click', () => {
      const md = buildPortfolioMarkdown(collectPortfolioSummary());
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u;
      a.download = 'learnai-engineering-portfolio.md';
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 1000);
      toast('Portfolio dossier (.md) exported');
    });
  }

  const printBtn = $('#printPortfolio');
  if (printBtn) {
    printBtn.addEventListener('click', () => window.print());
  }
}
