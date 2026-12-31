BEGIN;
CREATE TABLE IF NOT EXISTS alerts (
  id BIGSERIAL PRIMARY KEY,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('HIGH_RISK_ACCOUNT','SUSPICIOUS_TRANSACTION','SUSPICIOUS_NETWORK','DATASET_ANALYSIS')),
  severity TEXT NOT NULL CHECK (severity IN ('CRITICAL','HIGH','MEDIUM','LOW','INFO')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  dataset_id TEXT NOT NULL,
  account_id TEXT,
  transaction_id TEXT,
  risk_score NUMERIC,
  risk_level TEXT,
  status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','ACKNOWLEDGED','UNDER_INVESTIGATION','RESOLVED','DISMISSED')),
  source_reference JSONB NOT NULL DEFAULT '{}',
  fingerprint TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS alert_history (
  id BIGSERIAL PRIMARY KEY,
  alert_id BIGINT NOT NULL REFERENCES alerts(id),
  action TEXT NOT NULL,
  previous_value TEXT,
  new_value TEXT,
  investigator_id TEXT,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS alerts_filter_idx ON alerts (status, severity, alert_type, created_at DESC);
CREATE INDEX IF NOT EXISTS alert_history_alert_idx ON alert_history (alert_id);
COMMIT;
