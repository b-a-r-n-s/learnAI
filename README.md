# learnAI

**A practical, self-paced AI engineering curriculum & interactive workspace.**

Live deployment: [learnai-orpin.vercel.app](https://learnai-orpin.vercel.app)

---

## Highlights

- **Full 5-Division AI Engineering Syllabus:** 22 courses, 80 modules, and 102 structured lessons spanning *Engineering Foundations*, *Data & Machine Intelligence*, *Deep Learning & Model Development*, *Applied AI & Production Engineering*, and *Research & Professional Engineering*.
- **In-Browser Python 3 Lab (Pyodide WebAssembly):** Run Python snippets directly inside lessons and solve 48 hands-on coding & math labs with 81 automated assertion checks — zero local install required.
- **Interactive AI Visual Labs:** Embedded simulators for Gradient Descent convergence, Confusion Matrix & Decision Thresholds, Neuron Activation Saturation, Self-Attention & Causal Masking Heatmaps, and RAG Chunking/Retrieval budgets.
- **Spaced Repetition & Quick Review:** Leitner-style review scheduling with a 5-question Mixed Review drill right from the Dashboard and a `Needs review` curriculum filter.
- **Unified Editorial Experience:** Deep-forest & mint design system across onboarding, dashboard, curriculum browser, lesson workspace, and performance analytics.
- **Power-User Navigation:** Command Palette (`⌘K` / `Ctrl+K` or `/`), `[` / `]` lesson stepping, division & completion/bookmark filters, Markdown note export, and configurable daily study goals.
- **Authenticated Cloud Sync & Server Grading:** Email/password + OTP verification + password recovery via Neon Auth, JWT-verified serverless endpoints (`workspace`, `cloud`, `assessments`, `me`), optimistic concurrency conflict resolution, and PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY`).

---

## Project Architecture

```text
index.html                     Public onboarding shell & sample lesson preview
cloud/                         Auth client, session store, and onboarding styling
src/workspace/                 Modular source for the authenticated learning workspace
  ├── data/lessons.json        101 3-section lessons, hints, pitfalls, Python labs & checks
  ├── data/structure.json      Divisions, courses, and module hierarchy
  ├── styles/workspace.css     Unified forest-mint editorial design system
  ├── templates/body.html      Semantic workspace views, command palette & review drill
  └── scripts/
      ├── syntax.js            Zero-dependency syntax highlighter
      ├── python-runner.js     Lazy-loaded Pyodide WebAssembly Python 3 engine
      ├── visual-labs.js       5 interactive AI concept visualizers
      └── app.js               Routing, dashboard, labs, spaced review & analytics
scripts/build-workspace.mjs    Compiles src/workspace/ -> server/workspace.js & answer-keys.js
api/
  ├── workspace.js             JWT-authenticated workspace payload endpoint
  ├── cloud.js                 Optimistic-concurrency cloud snapshot sync (PostgreSQL RLS)
  ├── assessments.js           Server-side knowledge-check grading endpoint
  └── me.js                    JWT-authenticated learner profile & daily goal endpoint
db/                            Catalog metadata and versioned PostgreSQL migrations (001–004)
tests/smoke.cjs                Playwright E2E tests (onboarding + mounted workspace + labs)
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
