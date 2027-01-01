CREATE TABLE cases (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  case_id        TEXT GENERATED ALWAYS AS (public_id('CASE', id)) STORED UNIQUE,
  complaint_id   BIGINT NOT NULL REFERENCES complaints(id) ON DELETE RESTRICT,
  dataset_id     BIGINT REFERENCES datasets(id) ON DELETE RESTRICT,
  assigned_investigator_id BIGINT NOT NULL REFERENCES investigators(id) ON DELETE RESTRICT,
  account_id     BIGINT,
  fraud_category VARCHAR(100),
  status         TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at      TIMESTAMPTZ,
  CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL)),
  CHECK (account_id IS NULL OR dataset_id IS NOT NULL),
  FOREIGN KEY (dataset_id, account_id) REFERENCES accounts (dataset_id, id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX cases_one_open_per_complaint ON cases (complaint_id) WHERE status = 'OPEN';
CREATE INDEX cases_complaint_idx ON cases (complaint_id);
CREATE INDEX cases_dataset_idx ON cases (dataset_id);
CREATE INDEX cases_assigned_idx ON cases (assigned_investigator_id, status);
CREATE INDEX cases_status_idx ON cases (status, created_at DESC);

CREATE TABLE case_history (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  case_id         BIGINT NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
  action          TEXT NOT NULL CHECK (action IN ('CASE_CREATED', 'CASE_UPDATED', 'CASE_CLOSED', 'CASE_REOPENED', 'INVESTIGATION_STARTED', 'REPORT_GENERATED')),
  investigator_id BIGINT NOT NULL REFERENCES investigators(id) ON DELETE RESTRICT,
  remark          TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX case_history_case_idx ON case_history (case_id, created_at, id);

CREATE TRIGGER touch BEFORE UPDATE ON cases FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON case_history FOR EACH ROW EXECUTE FUNCTION reject_change();
