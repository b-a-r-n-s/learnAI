/* Guided Division Mini-Projects & Capstone Rubric Tracker */
const DIVISION_PROJECTS = [
  {
    id: 'div1-cli-toolkit',
    division: 1,
    code: 'P01',
    title: 'CLI Data Quality & Evaluation Toolkit',
    summary: 'Build a tested Python CLI that ingests CSV experiment logs, quarantines malformed records without losing valid zeros, and outputs a deterministic JSON evaluation report.',
    skills: ['Python 3', 'argparse', 'csv / json', 'unittest', 'Git & ADRs'],
    estimated: '3–5 hrs',
    deliverable: 'GitHub repository with CLI entry point, automated tests, sample CSV/JSON fixtures, and README.',
    starterSpec: `# Project P01 — CLI Data Quality & Evaluation Toolkit\n\n## Goal\nBuild \`eval_toolkit\` accepting \`--input scores.csv --output summary.json\`.\n\n## Requirements\n1. Preserve 0.0 as a valid observation; reject NaN, blanks, out-of-range (<0 or >1), and missing IDs.\n2. Write valid count, rejected count, mean, median, and rejection reasons to JSON (\`allow_nan=False\`).\n3. Separate pure computation from file I/O and verify with >= 6 unit tests.\n`,
    criteria: [
      'Pure core module separated from file I/O and CLI argument parsing',
      'Preserves 0.0 as valid while rejecting blanks, NaN, and out-of-range values',
      'Emits strict JSON summary with allow_nan=False and clean exit codes',
      'Unit test suite covers normal, boundary, empty, and malformed inputs',
      'Includes README with reproducible venv setup and one ADR'
    ]
  },
  {
    id: 'div2-tabular-ml',
    division: 2,
    code: 'P02',
    title: 'Leakage-Free Tabular ML Classifier',
    summary: 'Train and compare a calibrated linear baseline against a tree ensemble on grouped/time-ordered data, tune the decision threshold for asymmetric error cost, and publish an error slice audit.',
    skills: ['NumPy', 'Pipelines', 'Group / Time Splits', 'PR-AUC & Cost', 'Error Analysis'],
    estimated: '5–8 hrs',
    deliverable: 'Reproducible notebook or script, baseline-vs-model table, threshold analysis, and top-50 error taxonomy.',
    starterSpec: `# Project P02 — Leakage-Free Tabular ML Classifier\n\n## Goal\nCompare Logistic Regression vs Gradient Boosted Trees with zero train/test leakage.\n\n## Requirements\n1. Split strictly by entity group or timestamp; fit all preprocessing inside the train fold only.\n2. Tune probability threshold to minimize Cost = 5*FN + 1*FP.\n3. Categorize 50 highest-confidence errors into concrete root causes.\n`,
    criteria: [
      'Entity-grouped or chronological split with zero preprocessing leakage',
      'Trivial baseline + calibrated linear model + nonlinear tree comparison',
      'Decision threshold tuned explicitly to asymmetric FN/FP business cost',
      'Reports precision, recall, F1, PR-AUC, and cohort slice metrics',
      'Documented error analysis categorizing at least 30 real mistakes'
    ]
  },
  {
    id: 'div3-mini-transformer',
    division: 3,
    code: 'P03',
    title: 'Mini-Transformer & Training Diagnostics',
    summary: 'Implement scaled dot-product causal self-attention and a Pre-LayerNorm transformer block, prove causal invariance with unit tests, and log reproducible training/validation diagnostics.',
    skills: ['Attention', 'Causal Masking', 'Backprop', 'Regularization', 'Checkpointing'],
    estimated: '6–10 hrs',
    deliverable: 'Clean model implementation, causal mask invariance test, single-batch overfit verification, and training curves.',
    starterSpec: `# Project P03 — Mini-Transformer & Training Diagnostics\n\n## Goal\nImplement multi-head causal attention, verify zero future leakage, and train on a small text corpus.\n\n## Requirements\n1. Unit test verifying modifying tokens at t+1 never alters logits at <= t.\n2. Overfit a single 16-sequence batch to near-zero loss before full training.\n3. Save experiment manifest (seed, commit SHA, LR schedule, validation perplexity).\n`,
    criteria: [
      'Scaled dot-product attention with explicit tensor shape assertions',
      'Automated causal invariance unit test verifying zero future-token leakage',
      'Single-batch overfit sanity test passes before full training',
      'Logs train/val loss, gradient norms, and learning rate schedule',
      'Versioned checkpoint & reproducible run manifest saved'
    ]
  },
  {
    id: 'div4-guardrailed-rag',
    division: 4,
    code: 'P04',
    title: 'Guardrailed RAG & Evaluation Service',
    summary: 'Build a document Q&A backend with structure-aware chunking, hybrid lexical+vector retrieval, pre-retrieval access control, citation verification, and a prompt-injection eval suite.',
    skills: ['Chunking', 'Hybrid Retrieval', 'Pre-Retrieval ACL', 'JSON Schemas', 'Eval Suites'],
    estimated: '8–12 hrs',
    deliverable: 'API service with typed contracts, automated retrieval+faithfulness evals, and security threat model.',
    starterSpec: `# Project P04 — Guardrailed RAG & Evaluation Service\n\n## Goal\nServe grounded answers with citations while enforcing document-level access control.\n\n## Requirements\n1. Chunk along headings/tables with metadata (doc_id, section, acl_groups).\n2. Enforce ACL filtering BEFORE passages enter model context.\n3. Pass >= 15 eval cases including abstention and embedded prompt injections.\n`,
    criteria: [
      'Structure-aware chunking preserves headings, tables, and source metadata',
      'Pre-retrieval access control verified by cross-user isolation tests',
      'Generator abstains cleanly when retrieved context lacks evidence',
      'Automated eval suite tests Recall@k, citation faithfulness, and prompt injection',
      'Typed HTTP API contract with timeouts, request IDs, and cost telemetry'
    ]
  },
  {
    id: 'div5-paper-capstone',
    division: 5,
    code: 'P05',
    title: 'Paper Reproduction & Capstone Defense Bundle',
    summary: 'Reproduce a published baseline across multiple seeds, run targeted ablations explaining discrepancies, and assemble an independently reviewable engineering defense package.',
    skills: ['Research Methods', 'Multi-Seed Stats', 'Ablations', 'Reproducibility', 'Defense'],
    estimated: '10–16 hrs',
    deliverable: 'Clean repo runnable from scratch, multi-seed comparison report, failure gallery, and 10-minute defense brief.',
    starterSpec: `# Project P05 — Paper Reproduction & Capstone Defense Bundle\n\n## Goal\nReproduce a published claim honestly, quantify variance across >= 3 seeds, and defend trade-offs.\n\n## Requirements\n1. Extract paper claim checklist (dataset, preprocessing, hyperparams, eval metric).\n2. Run >= 3 seeds reporting mean ± confidence interval + at least 2 ablations.\n3. Document discrepancies, failure modes, compute cost, and honest limitations.\n`,
    criteria: [
      'Complete paper/project specification checklist and baseline comparison',
      'Multi-seed results (>= 3 seeds) with uncertainty intervals and ablations',
      'Fresh-clone reproducibility verified with pinned dependencies and tests',
      'Honest failure analysis and explicit system limitations documented',
      '10-minute engineering defense brief & live/recorded demo artifact ready'
    ]
  }
];

function getProjectState(pid) {
  if (!metrics.projects || typeof metrics.projects !== 'object') metrics.projects = {};
  if (!metrics.projects[pid] || typeof metrics.projects[pid] !== 'object') {
    metrics.projects[pid] = { checks: [], repoUrl: '', notes: '' };
  }
  if (!Array.isArray(metrics.projects[pid].checks)) metrics.projects[pid].checks = [];
  return metrics.projects[pid];
}

function projectProgressSummary() {
  let doneCriteria = 0, totalCriteria = 0, completedProjects = 0;
  for (const p of DIVISION_PROJECTS) {
    const st = getProjectState(p.id);
    const done = p.criteria.filter((_, idx) => st.checks.includes(idx)).length;
    doneCriteria += done;
    totalCriteria += p.criteria.length;
    if (done === p.criteria.length) completedProjects++;
  }
  return { doneCriteria, totalCriteria, completedProjects, totalProjects: DIVISION_PROJECTS.length };
}

function renderProjects() {
  const container = $('#projectsGrid');
  if (!container) return;
  const sum = projectProgressSummary();
  metricText('projSummaryCount', sum.completedProjects + ' / ' + sum.totalProjects + ' projects complete');
  metricText('projCriteriaCount', sum.doneCriteria + ' / ' + sum.totalCriteria + ' criteria verified');

  const E = escapeHTML;
  container.innerHTML = DIVISION_PROJECTS.map((p) => {
    const st = getProjectState(p.id);
    const doneCount = p.criteria.filter((_, idx) => st.checks.includes(idx)).length;
    const pct = Math.round((doneCount / p.criteria.length) * 100);
    const complete = doneCount === p.criteria.length;
    return (
      '<article class="project-card' + (complete ? ' is-done' : '') + '" data-project-id="' + E(p.id) + '">' +
        '<div class="project-head">' +
          '<div class="project-meta">' +
            '<span class="pill">' + E(p.code) + ' · Division 0' + p.division + '</span>' +
            '<span class="subtle">' + E(p.estimated) + '</span>' +
          '</div>' +
          '<span class="project-pct">' + doneCount + ' / ' + p.criteria.length + ' (' + pct + '%)</span>' +
        '</div>' +
        '<h2>' + E(p.title) + '</h2>' +
        '<p class="project-summary">' + E(p.summary) + '</p>' +
        '<div class="project-skills">' + p.skills.map((sk) => '<span>' + E(sk) + '</span>').join('') + '</div>' +
        '<div class="metric-rail" style="margin:12px 0 16px"><span style="width:' + pct + '%"></span></div>' +
        '<p class="subtle" style="margin:0 0 12px"><strong style="color:var(--text)">Deliverable:</strong> ' + E(p.deliverable) + '</p>' +
        '<div class="project-checklist">' +
          p.criteria.map((c, idx) => {
            const checked = st.checks.includes(idx);
            return '<label class="project-check' + (checked ? ' checked' : '') + '">' +
              '<input type="checkbox" data-proj-check="' + E(p.id) + ':' + idx + '"' + (checked ? ' checked' : '') + '>' +
              '<span>' + E(c) + '</span></label>';
          }).join('') +
        '</div>' +
        '<div class="project-footer">' +
          '<label class="project-url-wrap"><span class="subtle">Artifact / GitHub repo URL</span>' +
            '<input type="url" data-proj-url="' + E(p.id) + '" placeholder="https://github.com/you/project" value="' + E(st.repoUrl || '') + '" maxlength="300"></label>' +
          '<div class="project-actions">' +
            '<button type="button" class="secondary" data-proj-spec="' + E(p.id) + '">Download spec (.md)</button>' +
            '<a class="ghost-btn" href="#division-' + p.division + '">Review Division 0' + p.division + ' →</a>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }).join('');

  container.querySelectorAll('[data-proj-check]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const [pid, idxStr] = cb.dataset.projCheck.split(':');
      const idx = Number(idxStr);
      const st = getProjectState(pid);
      if (cb.checked) {
        if (!st.checks.includes(idx)) st.checks.push(idx);
      } else {
        st.checks = st.checks.filter((x) => x !== idx);
      }
      writeMetrics();
      renderProjects();
    });
  });

  container.querySelectorAll('[data-proj-url]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const st = getProjectState(inp.dataset.projUrl);
      st.repoUrl = inp.value.trim().slice(0, 300);
      writeMetrics();
    });
  });

  container.querySelectorAll('[data-proj-spec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const proj = DIVISION_PROJECTS.find((x) => x.id === btn.dataset.projSpec);
      if (!proj) return;
      const body = proj.starterSpec + '\n## Acceptance Checklist\n' + proj.criteria.map((c) => '- [ ] ' + c).join('\n') + '\n';
      downloadMarkdown('learnai-' + proj.id + '-spec.md', proj.code + ' — ' + proj.title, body);
      toast('Project spec downloaded');
    });
  });
}
