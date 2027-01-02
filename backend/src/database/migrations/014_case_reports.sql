-- Investigator edits to a case report, one row per case. Only this new table is added,
-- so existing data is not changed. NULL title, findings or reasons means "not edited":
-- the report then shows the automatically generated text.
CREATE TABLE case_reports (
  case_id            BIGINT PRIMARY KEY REFERENCES cases(id) ON DELETE RESTRICT,
  title              VARCHAR(150),
  findings           TEXT CHECK (char_length(findings) <= 5000),
  reasons            TEXT CHECK (char_length(reasons) <= 5000),
  remarks            TEXT CHECK (char_length(remarks) <= 5000),
  recommended_action TEXT CHECK (char_length(recommended_action) <= 5000),
  conclusion         TEXT CHECK (char_length(conclusion) <= 5000),
  version            INTEGER NOT NULL DEFAULT 1,
  updated_by         BIGINT NOT NULL REFERENCES investigators(id) ON DELETE RESTRICT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER touch BEFORE UPDATE ON case_reports FOR EACH ROW EXECUTE FUNCTION set_updated_at();
