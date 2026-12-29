# learnAI

**A practical, self-paced AI engineering curriculum & interactive workspace.**

Live deployment: [learnaiworkspace.vercel.app](https://learnaiworkspace.vercel.app)

---

## Highlights

- **Full 5-Division AI Engineering Syllabus:** 22 courses, 80 modules, and 102 structured lessons spanning *Engineering Foundations*, *Data & Machine Intelligence*, *Deep Learning & Model Development*, *Applied AI & Production Engineering*, and *Research & Professional Engineering*.
- **In-Browser Python 3 Lab (Pyodide WebAssembly):** Run Python snippets directly inside lessons and solve 48 hands-on coding & math labs with 81 automated assertion checks — zero local install required.
- **Interactive AI Visual Labs:** Embedded simulators for Gradient Descent convergence, Confusion Matrix & Decision Thresholds, Neuron Activation Saturation, Self-Attention & Causal Masking Heatmaps, and RAG Chunking/Retrieval budgets.
- **Spaced Repetition & Quick Review:** Leitner-style review scheduling with a 5-question Mixed Review drill right from the Dashboard and a `Needs review` curriculum filter.
- **Contextual Study Coach:** Built-in lesson coach (`✦ Coach` / `?` shortcut) with progressive mental-model breakdowns, practice guides, pitfalls, and a static Python draft analyzer.
- **Engineering Portfolio & Transcript Export:** Live deep-forest/mint SVG credential card, 22-course transcript table, print/PDF support, and one-click Markdown portfolio dossier compiling all saved notes and Python lab drafts.
- **Unified Editorial Experience:** Deep-forest & mint design system across onboarding, dashboard, curriculum browser, lesson workspace, performance analytics, and portfolio.
- **Power-User Navigation:** Command Palette (`⌘K` / `Ctrl+K` or `/`), `[` / `]` lesson stepping, division & completion/bookmark filters, Markdown note export, and configurable daily study goals.
- **Authenticated Cloud Sync & Normalized APIs:** Email/password + OTP verification + password recovery via Neon Auth, JWT-verified serverless endpoints (`workspace`, `cloud`, `assessments`, `me`, `progress`, `study-events`), optimistic concurrency conflict resolution, and PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY`).

---

## Project Architecture

```text
index.html                     Public onboarding shell & sample lesson preview
cloud/                         Auth client, session store, and onboarding styling
src/workspace/                 Modular source for the authenticated learning workspace
  ├── data/lessons.json        101 3-section lessons, hints, pitfalls, Python labs & checks
  ├── data/structure.json      Divisions, courses, and module hierarchy
  ├── styles/workspace.css     Unified forest-mint editorial design system
  ├── templates/body.html      Semantic workspace views, command palette, coach & review drill
  └── scripts/
      ├── syntax.js            Zero-dependency syntax highlighter
      ├── python-runner.js     Lazy-loaded Pyodide WebAssembly Python 3 engine
      ├── visual-labs.js       5 interactive AI concept visualizers
      ├── portfolio.js         SVG transcript generator & Markdown portfolio dossier export
      ├── coach.js             Contextual Study Coach & static Python draft analyzer
      └── app.js               Routing, dashboard, labs, spaced review & analytics
scripts/build-workspace.mjs    Compiles src/workspace/ -> server/workspace.js & answer-keys.js
api/
  ├── workspace.js             JWT-authenticated workspace payload endpoint
  ├── cloud.js                 Optimistic-concurrency cloud snapshot sync (PostgreSQL RLS)
  ├── assessments.js           Server-side knowledge-check grading endpoint
  ├── me.js                    JWT-authenticated learner profile & daily goal endpoint
  ├── progress.js              Normalized lesson progress, resume & optimistic-revision notes
  └── study-events.js          UUID-deduplicated bounded active study telemetry
db/                            Catalog metadata and versioned PostgreSQL migrations (001–004)
tests/
  ├── api.test.mjs             Node unit tests covering all 6 API handlers & curriculum sync
  └── smoke.cjs                Playwright E2E tests (onboarding + workspace + labs + portfolio)
```

---

## Local Development & Verification

```bash
# Install dependencies
npm install

# Compile modular workspace & build production frontend
npm run build

# Start Vite dev server
npm run dev

# Run Playwright regression & authenticated workspace E2E suite
npm test
```

> **Environment variables (Vercel / Neon):**
> - `VITE_NEON_AUTH_URL` — Neon Auth base URL for client auth flows
> - `NEON_AUTH_BASE_URL` & `NEON_AUTH_JWKS_URL` — JWT issuer & JWKS verification in `api/*`
> - `DATABASE_URL` — Non-owner PostgreSQL runtime role connection string (see [docs/backend.md](docs/backend.md))

---

## License

MIT — see [LICENSE](LICENSE).
