-- Fails if audit_logs already exists: in that case adapt the code to your table instead.
BEGIN;
CREATE TABLE audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  investigator_id text, investigator_name text,
  action text NOT NULL, category text NOT NULL, description text NOT NULL,
  resource_type text, resource_id text,
  ip_address text, request_id text,
  status text NOT NULL CHECK (status IN ('SUCCESS','FAILED','BLOCKED')),
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION audit_logs_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'audit_logs is append-only'; END $$;
CREATE TRIGGER audit_logs_no_change BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();
CREATE TRIGGER audit_logs_no_truncate BEFORE TRUNCATE ON audit_logs FOR EACH STATEMENT EXECUTE FUNCTION audit_logs_append_only();
CREATE INDEX idx_audit_created ON audit_logs (created_at DESC, id DESC);
CREATE INDEX idx_audit_investigator ON audit_logs (investigator_id, created_at DESC);
CREATE INDEX idx_audit_category ON audit_logs (category, created_at DESC);
CREATE INDEX idx_audit_resource ON audit_logs (resource_type, resource_id);
COMMIT;
-- Recommended: run the app as a non-owner role. Replace app_user with its name:
-- GRANT SELECT, INSERT ON audit_logs TO app_user;
