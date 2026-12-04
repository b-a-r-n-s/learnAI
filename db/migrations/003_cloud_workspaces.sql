-- Development-first cloud workspace snapshots. Client-side results are not verified mastery.
BEGIN;
CREATE TABLE learnai.cloud_workspaces (auth_issuer text NOT NULL CHECK(char_length(auth_issuer) BETWEEN 1 AND 512),auth_subject text NOT NULL CHECK(char_length(auth_subject) BETWEEN 1 AND 256),revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object' AND octet_length(snapshot::text)<=2800000),updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(auth_issuer,auth_subject));
ALTER TABLE learnai.cloud_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE learnai.cloud_workspaces FORCE ROW LEVEL SECURITY;
CREATE POLICY workspace_isolation ON learnai.cloud_workspaces USING (auth_issuer=current_setting('learnai.auth_issuer',true) AND auth_subject=current_setting('learnai.auth_subject',true)) WITH CHECK (auth_issuer=current_setting('learnai.auth_issuer',true) AND auth_subject=current_setting('learnai.auth_subject',true));
GRANT SELECT,INSERT,UPDATE ON learnai.cloud_workspaces TO learnai_runtime;
COMMIT;
