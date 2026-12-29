# learnAI backend phase

## Decision
Keep PostgreSQL portable; recommend Neon as host, pending owner provisioning. Neon project learnai (icy-dawn-56543033) is provisioned with separate production and development branches. Migrations 001 and 002 were applied to both; each has 5 divisions, 22 courses, 80 modules and 102 lessons. Vercel DATABASE_URL is configured separately for production and preview using a read-only non-owner runtime role. Managed Better Auth is enabled on development only, with email OTP verification. The existing local-first frontend remains live and unchanged. No passwords or tokens are stored in this repository.

## Database
Apply migrations 001_schema.sql, then 002_catalog.sql to a dedicated development database first. The catalog maps all 102 existing lesson routes to immutable identifiers, with 22 courses, 80 modules and 5 divisions. Never reuse a legacy index when the curriculum is reordered. Subsequent content changes require versioned migrations. Use a dedicated non-owner, non-BYPASSRLS application role, narrowly scoped grants, TLS, and pooled connections. Identity provisioning must use a separate trusted service and a verified auth issuer + subject. RLS is a defense-in-depth layer, not an authentication system.

## Planned authenticated API contract
- GET /api/me: verified identity and learner profile.
- PATCH /api/me: display name, timezone, optional self-paced goal.
- GET /api/progress: per-lesson progress, notes revisions and resume position.
- POST /api/reading: idempotent mark-read operation.
- POST /api/assessments: accept answers, score on server using trusted versioned answer key; preserve first pass.
- PUT /api/notes/:lesson: optimistic revision check; return conflict without overwriting.
- PUT /api/drafts/:lesson/:exercise: same revision policy.
- POST /api/study-events: bounded seconds, deduplicate by event UUID, validate timestamp, reject overlapping/abusive claims.
- POST /api/import-local: explicit preview and consent; separate unverified historical aggregates, merge completed reading/pass monotonically, never manufacture timestamps; exactly once per account.
- POST /api/logout: invalidate session without deleting guest progress or leaking another account's notes.

Require authenticated identity and server-side ownership for every private operation. Do not accept a learner UUID from the browser as authorization. Use parameterized queries and transaction-local set_config('learnai.learner_id', verified_id, true); never a session-level setting on a pooled connection. Add CSRF protection for cookie-authenticated mutations, rate limits, payload limits, audit-safe logging and an account-data deletion path. Server scoring is not a verified mastery assessment. Keep guest mode available and don't auto-upload browser storage on sign-in without consent.

## Shipped endpoints & release gate
- `GET /api/workspace`: JWT-authenticated workspace payload (`server/workspace.js`, compiled from `src/workspace/`).
- `GET / PUT /api/cloud`: Optimistic-concurrency cloud snapshot sync (`learnai.cloud_workspaces` with `FORCE ROW LEVEL SECURITY` via `003_cloud_workspaces.sql`).
- `POST /api/assessments`: JWT-authenticated server-side knowledge-check grading against authoritative `server/answer-keys.js`.
- `GET / PATCH /api/me`: JWT-authenticated learner profile & daily goal endpoint backed by `learnai.learners` (ready once `004_runtime_grants.sql` is applied to the runtime role).
- `GET / POST /api/progress`: JWT-authenticated normalized progress (`read_at`), resume position, and optimistic-revision notes endpoint backed by `learnai.lesson_progress`, `learnai.lesson_notes`, and `learnai.learner_resume`.
- `POST /api/study-events`: JWT-authenticated, UUID-deduplicated active study telemetry endpoint (`1..60s`, bounded timestamp window) backed by `learnai.study_events`.

Database provisioning and migrations `001`–`003` are applied. No production secrets belong in HTML or Git.

## Neon Graduation Runbook (`004_runtime_grants.sql`)
Until `004_runtime_grants.sql` is applied on Neon, the client writes authoritatively to `GET/PUT /api/cloud` (`learnai.cloud_workspaces`) and sends opportunistic, non-blocking updates to `/api/me`, `/api/progress`, and `/api/study-events`.

To graduate a Neon branch to full normalized table storage:
1. **Apply on Development branch first** (as database owner in Neon SQL Editor or `psql`):
   - Inspect [`db/migrations/004_runtime_grants.sql`](../db/migrations/004_runtime_grants.sql) and replace the placeholder runtime role name if your Vercel `DATABASE_URL` role differs.
   - Run `004_runtime_grants.sql` inside a transaction on the **development** branch.
2. **Verify Row-Level Security (RLS) & API isolation** using the non-owner runtime role:
   - Confirm `GET /api/me`, `PATCH /api/me`, `GET/POST /api/progress`, and `POST /api/study-events` succeed with a valid Neon Auth JWT and return `401` without one.
   - Sign in with two distinct test accounts and confirm neither can read or overwrite the other's rows across `learnai.learners`, `learnai.lesson_progress`, `learnai.lesson_notes`, and `learnai.study_events`.
   - Confirm `POST /api/study-events` deduplicates identical `eventId` UUIDs and rejects `activeSeconds > 60`.
3. **Promote to Production branch:**
   - Apply the same verified `004_runtime_grants.sql` migration to the **production** Neon branch.
   - Keep `learnai.cloud_workspaces` active for full-workspace JSON snapshot portability (backup export/import, offline recovery, and conflict resolution).

