CREATE TABLE complaints (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  complaint_id     TEXT GENERATED ALWAYS AS (public_id('CMP', id)) STORED UNIQUE,
  user_id          BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title            VARCHAR(200) NOT NULL CHECK (btrim(title) <> ''),
  description      TEXT NOT NULL CHECK (btrim(description) <> ''),
  category         VARCHAR(100),
  amount           NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  transaction_id   VARCHAR(100),
  incident_date    DATE NOT NULL,
  transaction_date DATE,
  payment_method   VARCHAR(50),
  bank_name        VARCHAR(100),
  recipient        VARCHAR(200),
  status           TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED')),
  remark           TEXT,
  assigned_investigator_id BIGINT REFERENCES investigators(id) ON DELETE RESTRICT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);
CREATE INDEX complaints_user_idx ON complaints (user_id, created_at DESC);
CREATE INDEX complaints_status_idx ON complaints (status, created_at DESC);
CREATE INDEX complaints_assigned_idx ON complaints (assigned_investigator_id);

CREATE TABLE evidence (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  evidence_id   TEXT GENERATED ALWAYS AS (public_id('EVD', id)) STORED UNIQUE,
  complaint_id  BIGINT NOT NULL,
  uploaded_by   BIGINT NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  storage_key   TEXT NOT NULL UNIQUE,
  mime_type     TEXT NOT NULL CHECK (mime_type IN ('image/png', 'image/jpeg', 'application/pdf')),
  size_bytes    INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  description   TEXT,
  uploaded_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at    TIMESTAMPTZ,
  -- The uploader must be the user who owns the complaint.
  FOREIGN KEY (complaint_id, uploaded_by) REFERENCES complaints (id, user_id) ON DELETE RESTRICT
);
CREATE INDEX evidence_complaint_idx ON evidence (complaint_id);

CREATE TRIGGER touch BEFORE UPDATE ON complaints FOR EACH ROW EXECUTE FUNCTION set_updated_at();
