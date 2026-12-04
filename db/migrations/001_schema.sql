-- learnAI 001: self-paced PostgreSQL data model
-- Apply as migration owner; use a separate non-owner runtime role.
BEGIN;
CREATE SCHEMA IF NOT EXISTS learnai;
CREATE TABLE learnai.divisions (
 id smallint PRIMARY KEY CHECK (id > 0), title text NOT NULL
);
CREATE TABLE learnai.courses (
 id text PRIMARY KEY, division_id smallint NOT NULL REFERENCES learnai.divisions(id), title text NOT NULL
);
CREATE TABLE learnai.modules (
 id text PRIMARY KEY, course_id text NOT NULL REFERENCES learnai.courses(id), position smallint NOT NULL CHECK (position>0), title text NOT NULL,
 UNIQUE(course_id,position)
);
CREATE TABLE learnai.lessons (
 id text PRIMARY KEY, module_id text NOT NULL REFERENCES learnai.modules(id), position smallint NOT NULL CHECK(position>0),
 legacy_index integer NOT NULL UNIQUE CHECK(legacy_index>=0), title text NOT NULL,
 question_count smallint NOT NULL CHECK(question_count BETWEEN 1 AND 100),
 UNIQUE(module_id,position)
);
CREATE TABLE learnai.learners (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 auth_issuer text NOT NULL, auth_subject text NOT NULL,
 display_name text CHECK(char_length(display_name)<=80),
 time_zone text NOT NULL DEFAULT 'UTC', daily_goal_minutes smallint CHECK(daily_goal_minutes BETWEEN 5 AND 480),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(auth_issuer,auth_subject)
);
CREATE TABLE learnai.lesson_progress (
 learner_id uuid NOT NULL REFERENCES learnai.learners(id) ON DELETE CASCADE,
 lesson_id text NOT NULL REFERENCES learnai.lessons(id),
 read_at timestamptz, passed_at timestamptz, legacy_read boolean NOT NULL DEFAULT false,
 legacy_passed boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(learner_id,lesson_id)
);
CREATE TABLE learnai.lesson_notes (
 learner_id uuid NOT NULL REFERENCES learnai.learners(id) ON DELETE CASCADE,
 lesson_id text NOT NULL REFERENCES learnai.lessons(id),
 body text NOT NULL DEFAULT '' CHECK(char_length(body)<=12000),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(learner_id,lesson_id)
);
CREATE TABLE learnai.practice_drafts (
 learner_id uuid NOT NULL REFERENCES learnai.learners(id) ON DELETE CASCADE,
 lesson_id text NOT NULL REFERENCES learnai.lessons(id),
 exercise_key text NOT NULL CHECK(char_length(exercise_key) BETWEEN 1 AND 64),
 body text NOT NULL DEFAULT '' CHECK(char_length(body)<=12000),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(learner_id,lesson_id,exercise_key)
);
CREATE TABLE learnai.assessment_attempts (
 learner_id uuid NOT NULL REFERENCES learnai.learners(id) ON DELETE CASCADE,
 event_id uuid NOT NULL, lesson_id text NOT NULL REFERENCES learnai.lessons(id),
 score smallint NOT NULL CHECK(score>=0), question_count smallint NOT NULL CHECK(question_count BETWEEN 1 AND 100),
 submitted_at timestamptz NOT NULL DEFAULT now(), CHECK(score<=question_count),
 PRIMARY KEY(learner_id,event_id)
);
CREATE INDEX assessment_attempts_by_lesson ON learnai.assessment_attempts(learner_id,lesson_id,submitted_at DESC);
CREATE TABLE learnai.study_events (
 learner_id uuid NOT NULL REFERENCES learnai.learners(id) ON DELETE CASCADE,
 event_id uuid NOT NULL, lesson_id text NOT NULL REFERENCES learnai.lessons(id),
 active_seconds integer NOT NULL CHECK(active_seconds BETWEEN 1 AND 60),
 occurred_at timestamptz NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(learner_id,event_id)
);
CREATE INDEX study_events_by_date ON learnai.study_events(learner_id,occurred_at);
CREATE TABLE learnai.module_completions (
 learner_id uuid NOT NULL REFERENCES learnai.learners(id) ON DELETE CASCADE,
 module_id text NOT NULL REFERENCES learnai.modules(id), completed_at timestamptz,
 active_seconds bigint CHECK(active_seconds>=0), partial_history boolean NOT NULL DEFAULT false,
 PRIMARY KEY(learner_id,module_id)
);
CREATE TABLE learnai.learner_resume (
 learner_id uuid PRIMARY KEY REFERENCES learnai.learners(id) ON DELETE CASCADE,
 lesson_id text NOT NULL REFERENCES learnai.lessons(id), updated_at timestamptz NOT NULL DEFAULT now()
);
-- Legacy aggregate imports are explicitly separate from server-scored attempts.
-- A single import per account prevents duplicate historical totals.
CREATE TABLE learnai.legacy_imports (
 learner_id uuid PRIMARY KEY REFERENCES learnai.learners(id) ON DELETE CASCADE,
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
 imported_at timestamptz NOT NULL DEFAULT now()
);
-- Every private table is fail-closed when a transaction has no verified learner context.
DO $$
DECLARE tbl text;
BEGIN
 FOREACH tbl IN ARRAY ARRAY['learners','lesson_progress','lesson_notes','practice_drafts','assessment_attempts','study_events','module_completions','learner_resume','legacy_imports']
 LOOP
  EXECUTE format('ALTER TABLE learnai.%I ENABLE ROW LEVEL SECURITY',tbl);
  EXECUTE format('ALTER TABLE learnai.%I FORCE ROW LEVEL SECURITY',tbl);
  EXECUTE format('CREATE POLICY learner_isolation ON learnai.%I USING (%I = NULLIF(current_setting(''learnai.learner_id'',true),'''')::uuid) WITH CHECK (%I = NULLIF(current_setting(''learnai.learner_id'',true),'''')::uuid)',tbl,CASE WHEN tbl='learners' THEN 'id' ELSE 'learner_id' END,CASE WHEN tbl='learners' THEN 'id' ELSE 'learner_id' END);
 END LOOP;
END $$;
-- Runtime must set transaction-local learnai.learner_id from a verified auth identity.
-- Provisioning of learner identities is a separate privileged auth service; do not grant BYPASSRLS to runtime.
REVOKE ALL ON SCHEMA learnai FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA learnai FROM PUBLIC;
COMMIT;
