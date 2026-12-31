# learnAI

**A practical, self-paced AI engineering curriculum & interactive workspace.**

Live deployment: [learnaiworkspace.vercel.app](https://learnaiworkspace.vercel.app)

---

## Highlights

- **Full 5-Division AI Engineering Syllabus:** 22 courses, 80 modules, and 102 structured lessons spanning *Engineering Foundations*, *Data & Machine Intelligence*, *Deep Learning & Model Development*, *Applied AI & Production Engineering*, and *Research & Professional Engineering*.
- **5 Guided Division Mini-Projects (`#projects`):** End-to-end engineering capstones (`P01`–`P05`) with acceptance checklists, artifact/GitHub URL tracking, downloadable `.md` specifications, and automatic inclusion in the exported Portfolio Dossier.
- **In-Browser Python 3 + NumPy Lab & Persistent Sandbox (`#sandbox`):** Pyodide WebAssembly engine with on-demand `numpy` loading powering 88 hands-on lesson labs (207 CI-verified assertion checks across Divisions 1–5, including 100% of Data/ML, Deep Learning, and Applied GenAI/RAG/Agents/MLOps) plus a persistent scratchpad with 5 AI/ML presets and cloud-synced saved snippets.
- **Interactive AI Visual Labs:** Embedded simulators for Gradient Descent convergence, Confusion Matrix & Decision Thresholds, Neuron Activation Saturation, Self-Attention & Causal Masking Heatmaps, and RAG Chunking/Retrieval budgets.
- **Interactive Public Preview:** Try an interactive 3-step Python binding trace, mini Gradient Descent explorer, and 5-division roadmap without creating an account.
- **Spaced Repetition & Quick Review:** Leitner-style review scheduling with a 5-question Mixed Review drill right from the Dashboard and a `Needs review` curriculum filter.
- **Contextual Study Coach:** Built-in lesson coach (`✦ Coach` / `?` shortcut) with progressive mental-model breakdowns, practice guides, pitfalls, and a static Python draft analyzer.
- **Engineering Portfolio & Transcript Export:** Live deep-forest/mint SVG credential card, 22-course transcript table, print/PDF support, and one-click Markdown portfolio dossier compiling projects, saved notes, and Python lab drafts.
- **Installable Mobile PWA & Data Portability:** Web App Manifest + privacy-safe Service Worker (never caches `/api/*`), plus full Account & Data Settings with validated `.json` workspace backup export & import.
- **Authenticated Cloud Sync & Normalized APIs:** Email/password + OTP verification + password recovery via Neon Auth, JWT-verified serverless endpoints (`workspace`, `cloud`, `assessments`, `me`, `progress`, `study-events`), optimistic concurrency conflict resolution, and PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY`).

---

## Project Architecture

```text
index.html                     Public onboarding shell & interactive lesson/GD preview
public/                        Favicon, PWA manifest.webmanifest & privacy-safe sw.js
cloud/                         Auth client, session store, backup import/export & onboarding CSS
src/workspace/                 Modular source for the authenticated learning workspace
  ├── data/lessons.json        101 3-section lessons, hints, pitfalls, Python labs & checks
  ├── data/structure.json      Divisions, courses, and module hierarchy
  ├── styles/workspace.css     Unified forest-mint editorial design system
  ├── templates/body.html      Semantic workspace views, projects, sandbox, palette & coach
  └── scripts/
      ├── syntax.js            Zero-dependency syntax highlighter
      ├── python-runner.js     Lazy-loaded Pyodide WebAssembly Python 3 + on-demand NumPy
      ├── visual-labs.js       5 interactive AI concept visualizers
      ├── projects.js          5 Guided Division Mini-Projects (P01–P05) & .md spec export
      ├── sandbox.js           Persistent Python/NumPy Scratchpad, presets & saved snippets
      ├── portfolio.js         SVG transcript generator & Markdown portfolio dossier export
      ├── coach.js             Contextual Study Coach & static Python draft analyzer
      └── app.js               Routing, dashboard, labs, spaced review, telemetry & analytics
scripts/build-workspace.mjs    Compiles src/workspace/ -> server/workspace.js & answer-keys.js
api/
  ├── workspace.js             JWT-authenticated workspace payload endpoint
  ├── cloud.js                 Optimistic-concurrency cloud snapshot sync (PostgreSQL RLS)
  ├── assessments.js           Server-side knowledge-check grading endpoint
  ├── me.js                    JWT-authenticated learner profile & daily goal endpoint
  ├── progress.js              Normalized lesson progress, resume & optimistic-revision notes
  ├── study-events.js          UUID-deduplicated bounded active study telemetry
  └── tutor.js                 JWT-authenticated, rate-limited Context-Aware AI Tutor (Gemini/OpenAI)
db/                            Catalog metadata and versioned PostgreSQL migrations (001–004)
tests/
  ├── api.test.mjs             Node unit tests covering all 7 API handlers, curriculum sync & Python 3 lab verifier
  └── smoke.cjs                Playwright E2E tests (onboarding, preview, labs, AI tutor, projects, sandbox)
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
> - `GEMINI_API_KEY` *(or `OPENAI_API_KEY`)* — Activates live replies in the **✦ Ask AI** tutor inside Study Coach (`/api/tutor`; defaults to `gemini-2.5-flash` or `gpt-4.1-mini`)

---

## License

MIT — see [LICENSE](LICENSE).
