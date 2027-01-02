-- Investigation alerts and business fraud rules.
CREATE TABLE alerts (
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
CREATE TABLE alert_history (
  id BIGSERIAL PRIMARY KEY,
  alert_id BIGINT NOT NULL REFERENCES alerts(id),
  action TEXT NOT NULL,
  previous_value TEXT,
  new_value TEXT,
  investigator_id TEXT,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX alerts_filter_idx ON alerts (status, severity, alert_type, created_at DESC);
CREATE INDEX alert_history_alert_idx ON alert_history (alert_id);
CREATE TABLE fraud_detection_rules (
  rule_id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL,
  rule_group TEXT NOT NULL, severity TEXT NOT NULL CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),
  explanation TEXT NOT NULL, params JSONB NOT NULL, enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE rule_evaluation_results (
  id BIGSERIAL PRIMARY KEY, dataset_id TEXT NOT NULL, account_id TEXT NOT NULL,
  ml_score NUMERIC, ml_level TEXT, combined_score NUMERIC, combined_level TEXT, highest_severity TEXT,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (dataset_id, account_id));
CREATE TABLE triggered_rules (
  evaluation_id BIGINT NOT NULL REFERENCES rule_evaluation_results(id) ON DELETE CASCADE,
  rule_id TEXT NOT NULL REFERENCES fraud_detection_rules(rule_id),
  severity TEXT NOT NULL, explanation TEXT NOT NULL, observed JSONB NOT NULL, transaction_ids JSONB NOT NULL,
  PRIMARY KEY (evaluation_id, rule_id));
CREATE TABLE rule_configuration_history (
  id BIGSERIAL PRIMARY KEY, rule_id TEXT NOT NULL REFERENCES fraud_detection_rules(rule_id),
  changed_by TEXT NOT NULL, previous JSONB NOT NULL, next JSONB NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX triggered_rules_rule_idx ON triggered_rules (rule_id);
