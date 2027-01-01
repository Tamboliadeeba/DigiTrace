-- Preliminary summaries of an analysis run. Risk scores stay in account_risk_results (Phase 09).
CREATE TABLE analysis_results (
  analysis_job_id BIGINT PRIMARY KEY REFERENCES analysis_jobs(id) ON DELETE RESTRICT,
  summary         JSONB NOT NULL,
  activity        JSONB NOT NULL,
  accounts        JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
