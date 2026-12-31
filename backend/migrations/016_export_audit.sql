CREATE TABLE IF NOT EXISTS export_audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  investigator_id text NOT NULL, action text NOT NULL, record_type text, format text,
  record_count int, status text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
