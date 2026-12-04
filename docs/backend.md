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

## Release gate
Database provisioning and initial migrations are complete. Development RLS read-isolation tests passed: no identity exposes zero rows, learner A can read its own record but not learner B's. Runtime credentials remain read-only. Production authentication, narrow write grants, server-side API implementation, client sync, and end-to-end app connectivity/auth testing remain outstanding. Development contains two synthetic learners used for isolation tests; production has no learner records. Test two-account isolation and missing identity, concurrent note revisions, repeated event imports, failed quizzes after pass, logout/login, offline edits, storage failure, mobile navigation, and multi-device recovery before enabling cloud sync in production. No production secrets belong in HTML or Git.
