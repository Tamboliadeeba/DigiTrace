-- Phase 11: investigation cases and append-only history.
-- Assumes complaints(complaint_id) and datasets(dataset_id) are TEXT/VARCHAR
-- primary or unique keys. Edit the REFERENCES lines if yours differ.
-- Plain CREATE on purpose: if a "cases" table already exists, this stops
-- instead of silently reusing an incompatible one.
BEGIN;

CREATE SEQUENCE case_number_seq;

CREATE TABLE cases (
  case_id      text PRIMARY KEY,
  complaint_id text NOT NULL REFERENCES complaints (complaint_id),
  dataset_id   text NOT NULL REFERENCES datasets (dataset_id),
  status       text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  created_by   text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at   timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT cases_complaint_dataset_unique UNIQUE (complaint_id, dataset_id)
);
CREATE INDEX cases_status_created_idx ON cases (status, created_at DESC);
CREATE INDEX cases_dataset_idx ON cases (dataset_id);

CREATE TABLE case_history (
  history_id      bigserial PRIMARY KEY,
  case_id         text NOT NULL REFERENCES cases (case_id),
  action          text NOT NULL CHECK (action IN
                    ('CASE_CREATED', 'CASE_CLOSED', 'CASE_REOPENED', 'REMARK_ADDED')),
  investigator_id text NOT NULL,
  remark          text CHECK (char_length(remark) <= 2000),
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX case_history_case_idx ON case_history (case_id, history_id);

CREATE FUNCTION case_history_is_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'case_history is append-only';
END;
$$;

CREATE TRIGGER case_history_no_change
  BEFORE UPDATE OR DELETE ON case_history
  FOR EACH ROW EXECUTE FUNCTION case_history_is_append_only();
CREATE TRIGGER case_history_no_truncate
  BEFORE TRUNCATE ON case_history
  FOR EACH STATEMENT EXECUTE FUNCTION case_history_is_append_only();

COMMIT;
