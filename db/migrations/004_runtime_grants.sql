-- learnAI 004: least-privilege runtime grants for normalized learner tables
-- Apply as migration owner once normalized API endpoints are promoted to production.
-- All learner tables remain protected by ENABLE + FORCE ROW LEVEL SECURITY (001_schema.sql).
BEGIN;

GRANT USAGE ON SCHEMA learnai TO learnai_runtime;

-- Curriculum catalog is strictly read-only at runtime.
GRANT SELECT ON
  learnai.divisions,
  learnai.courses,
  learnai.modules,
  learnai.lessons
TO learnai_runtime;

-- Private learner records require transaction-local learnai.learner_id set from a verified JWT.
GRANT SELECT, INSERT, UPDATE ON
  learnai.learners,
  learnai.lesson_progress,
  learnai.lesson_notes,
  learnai.practice_drafts,
  learnai.assessment_attempts,
  learnai.study_events,
  learnai.module_completions,
  learnai.learner_resume,
  learnai.legacy_imports
TO learnai_runtime;

-- Explicit account-deletion support scoped strictly to the verified learner via RLS.
GRANT DELETE ON learnai.learners TO learnai_runtime;

COMMIT;
