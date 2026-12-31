BEGIN;
CREATE TABLE IF NOT EXISTS ml_model_versions (
  version_id TEXT PRIMARY KEY, name TEXT NOT NULL, algorithm TEXT, training_dataset_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('TRAINING','EVALUATING','READY','ACTIVE','INACTIVE','FAILED','ARCHIVED')),
  config JSONB NOT NULL DEFAULT '{}', baseline JSONB, artifact_sha256 TEXT,  -- NULL = your existing built-in model
  trained_at TIMESTAMPTZ, approved_by TEXT, approved_at TIMESTAMPTZ, activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS one_active_model ON ml_model_versions (status) WHERE status = 'ACTIVE';
CREATE TABLE IF NOT EXISTS model_evaluations (
  id BIGSERIAL PRIMARY KEY, version_id TEXT NOT NULL REFERENCES ml_model_versions(version_id),
  split TEXT NOT NULL CHECK (split IN ('train','test','active_on_test')),
  metrics JSONB NOT NULL, evaluated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS model_training_jobs (
  id BIGSERIAL PRIMARY KEY, version_id TEXT NOT NULL REFERENCES ml_model_versions(version_id),
  dataset_id TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('RUNNING','COMPLETED','FAILED')),
  error TEXT, started_by TEXT NOT NULL, started_at TIMESTAMPTZ NOT NULL DEFAULT now(), finished_at TIMESTAMPTZ);
CREATE UNIQUE INDEX IF NOT EXISTS one_running_job ON model_training_jobs (status) WHERE status = 'RUNNING';
CREATE TABLE IF NOT EXISTS model_monitoring_logs (
  id BIGSERIAL PRIMARY KEY, dataset_id TEXT NOT NULL, version_id TEXT NOT NULL REFERENCES ml_model_versions(version_id),
  status TEXT NOT NULL CHECK (status IN ('COMPLETED','FAILED')), low INT, medium INT, high INT,
  duration_ms INT, quality JSONB, error_type TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (dataset_id, version_id));
CREATE TABLE IF NOT EXISTS model_drift_results (
  id BIGSERIAL PRIMARY KEY, dataset_id TEXT NOT NULL, version_id TEXT NOT NULL REFERENCES ml_model_versions(version_id),
  results JSONB NOT NULL, checked_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS model_activation_history (
  id BIGSERIAL PRIMARY KEY, version_id TEXT NOT NULL REFERENCES ml_model_versions(version_id),
  previous_version_id TEXT, action TEXT NOT NULL, done_by TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now());
-- Registers the model you already use. No metrics are invented for it.
INSERT INTO ml_model_versions (version_id,name,status,activated_at)
SELECT 'v1','DigiTrace mule model','ACTIVE',now() WHERE NOT EXISTS (SELECT 1 FROM ml_model_versions)
ON CONFLICT DO NOTHING;
COMMIT;
