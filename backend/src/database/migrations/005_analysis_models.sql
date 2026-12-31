CREATE TABLE model_versions (
  id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  version             VARCHAR(50) NOT NULL UNIQUE,
  description         TEXT,
  trained_at          TIMESTAMPTZ,
  training_dataset_id BIGINT REFERENCES datasets(id) ON DELETE RESTRICT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE model_metrics (
  id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  model_version_id      BIGINT NOT NULL REFERENCES model_versions(id) ON DELETE RESTRICT,
  "precision"           NUMERIC(5,4) CHECK ("precision" BETWEEN 0 AND 1),
  recall                NUMERIC(5,4) CHECK (recall BETWEEN 0 AND 1),
  extra_metrics         JSONB NOT NULL DEFAULT '{}',
  evaluation_dataset_id BIGINT REFERENCES datasets(id) ON DELETE RESTRICT,
  evaluated_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (evaluated_at IS NOT NULL OR ("precision" IS NULL AND recall IS NULL))
);
CREATE INDEX model_metrics_version_idx ON model_metrics (model_version_id, evaluated_at DESC);

CREATE FUNCTION require_trained_model() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.evaluated_at IS NOT NULL AND EXISTS (SELECT 1 FROM model_versions WHERE id = NEW.model_version_id AND trained_at IS NULL) THEN
    RAISE EXCEPTION 'An untrained model cannot be marked as evaluated' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trained_only BEFORE INSERT OR UPDATE ON model_metrics FOR EACH ROW EXECUTE FUNCTION require_trained_model();

CREATE TABLE analysis_jobs (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dataset_id       BIGINT NOT NULL REFERENCES datasets(id) ON DELETE RESTRICT,
  requested_by     BIGINT NOT NULL REFERENCES investigators(id) ON DELETE RESTRICT,
  model_version_id BIGINT REFERENCES model_versions(id) ON DELETE RESTRICT,
  status           TEXT NOT NULL DEFAULT 'PROCESSING' CHECK (status IN ('PROCESSING', 'COMPLETED', 'FAILED')),
  started_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at     TIMESTAMPTZ,
  error_message    TEXT,
  CHECK ((status = 'PROCESSING') = (completed_at IS NULL)),
  UNIQUE (id, dataset_id)
);
-- Only one running job per dataset.
CREATE UNIQUE INDEX analysis_jobs_one_running ON analysis_jobs (dataset_id) WHERE status = 'PROCESSING';
CREATE INDEX analysis_jobs_dataset_idx ON analysis_jobs (dataset_id, started_at DESC);

CREATE TABLE account_risk_results (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  analysis_job_id BIGINT NOT NULL,
  dataset_id      BIGINT NOT NULL,
  account_id      BIGINT NOT NULL,
  risk_score      SMALLINT NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
  -- Calculated from the score, so the two can never disagree.
  risk_level      TEXT GENERATED ALWAYS AS (CASE WHEN risk_score >= 70 THEN 'HIGH' WHEN risk_score >= 40 THEN 'MEDIUM' ELSE 'LOW' END) STORED,
  total_in        NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (total_in >= 0),
  total_out       NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (total_out >= 0),
  incoming_count  INTEGER NOT NULL DEFAULT 0 CHECK (incoming_count >= 0),
  outgoing_count  INTEGER NOT NULL DEFAULT 0 CHECK (outgoing_count >= 0),
  analyzed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (analysis_job_id, account_id),
  FOREIGN KEY (analysis_job_id, dataset_id) REFERENCES analysis_jobs (id, dataset_id) ON DELETE RESTRICT,
  FOREIGN KEY (dataset_id, account_id) REFERENCES accounts (dataset_id, id) ON DELETE RESTRICT
);
CREATE INDEX risk_results_level_idx ON account_risk_results (dataset_id, risk_level, risk_score DESC);

CREATE TABLE risk_explanations (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  risk_result_id BIGINT NOT NULL REFERENCES account_risk_results(id) ON DELETE RESTRICT,
  explanation    TEXT NOT NULL CHECK (btrim(explanation) <> ''),
  rule_code      VARCHAR(80),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX risk_explanations_result_idx ON risk_explanations (risk_result_id);

CREATE TABLE suspicious_networks (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  analysis_job_id BIGINT NOT NULL,
  dataset_id      BIGINT NOT NULL,
  label           VARCHAR(100) NOT NULL,
  summary         TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, dataset_id),
  FOREIGN KEY (analysis_job_id, dataset_id) REFERENCES analysis_jobs (id, dataset_id) ON DELETE RESTRICT
);
CREATE INDEX networks_job_idx ON suspicious_networks (analysis_job_id);

CREATE TABLE network_members (
  network_id BIGINT NOT NULL,
  dataset_id BIGINT NOT NULL,
  account_id BIGINT NOT NULL,
  role       VARCHAR(50),
  PRIMARY KEY (network_id, account_id),
  FOREIGN KEY (network_id, dataset_id) REFERENCES suspicious_networks (id, dataset_id) ON DELETE RESTRICT,
  FOREIGN KEY (dataset_id, account_id) REFERENCES accounts (dataset_id, id) ON DELETE RESTRICT
);
CREATE INDEX network_members_account_idx ON network_members (dataset_id, account_id);

-- Results of the most recent completed job of each dataset.
CREATE VIEW latest_account_risk AS
SELECT r.* FROM account_risk_results r
JOIN (SELECT DISTINCT ON (dataset_id) id FROM analysis_jobs WHERE status = 'COMPLETED'
      ORDER BY dataset_id, completed_at DESC, id DESC) j ON j.id = r.analysis_job_id;
