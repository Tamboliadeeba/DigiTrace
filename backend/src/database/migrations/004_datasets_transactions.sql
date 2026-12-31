CREATE TABLE datasets (
  id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dataset_id              TEXT GENERATED ALWAYS AS (public_id('DS', id)) STORED UNIQUE,
  name                    VARCHAR(200) NOT NULL,
  original_filename       VARCHAR(255) NOT NULL,
  storage_key             TEXT NOT NULL UNIQUE,
  uploaded_by             BIGINT NOT NULL REFERENCES investigators(id) ON DELETE RESTRICT,
  row_count               INTEGER NOT NULL DEFAULT 0 CHECK (row_count >= 0),
  status                  TEXT NOT NULL DEFAULT 'UPLOADED' CHECK (status IN ('UPLOADED', 'PROCESSING', 'COMPLETED', 'FAILED')),
  uploaded_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  processing_started_at   TIMESTAMPTZ,
  processing_completed_at TIMESTAMPTZ,
  error_message           TEXT,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX datasets_uploader_idx ON datasets (uploaded_by, uploaded_at DESC);

-- Accounts belong to one dataset. No account-holder details are stored.
CREATE TABLE accounts (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dataset_id    BIGINT NOT NULL REFERENCES datasets(id) ON DELETE RESTRICT,
  account_ref   VARCHAR(100) NOT NULL CHECK (btrim(account_ref) <> ''),
  first_seen_at TIMESTAMPTZ,
  last_seen_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (last_seen_at >= first_seen_at),
  UNIQUE (dataset_id, account_ref),
  UNIQUE (dataset_id, id)
);
CREATE INDEX accounts_ref_idx ON accounts (account_ref);

CREATE TABLE transactions (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dataset_id      BIGINT NOT NULL REFERENCES datasets(id) ON DELETE RESTRICT,
  transaction_ref VARCHAR(100) NOT NULL CHECK (btrim(transaction_ref) <> ''),
  from_account_id BIGINT NOT NULL,
  to_account_id   BIGINT NOT NULL,
  amount          NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  occurred_at     TIMESTAMPTZ NOT NULL,
  payment_type    TEXT CHECK (payment_type IN ('UPI', 'IMPS', 'NEFT', 'RTGS')),
  -- Unique inside a dataset only: graph edges need distinct ids, but two files may reuse them.
  UNIQUE (dataset_id, transaction_ref),
  -- Both accounts must belong to the same dataset as the transaction.
  FOREIGN KEY (dataset_id, from_account_id) REFERENCES accounts (dataset_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (dataset_id, to_account_id) REFERENCES accounts (dataset_id, id) ON DELETE RESTRICT
);
CREATE INDEX transactions_ref_idx ON transactions (transaction_ref);
CREATE INDEX transactions_from_idx ON transactions (dataset_id, from_account_id, occurred_at);
CREATE INDEX transactions_to_idx ON transactions (dataset_id, to_account_id, occurred_at);

-- Relationships are derived, so transaction data is never stored twice.
CREATE VIEW account_relationships AS
SELECT dataset_id, from_account_id AS source_account_id, to_account_id AS target_account_id,
       count(*) AS transaction_count, sum(amount) AS total_amount,
       min(occurred_at) AS first_at, max(occurred_at) AS last_at
FROM transactions GROUP BY dataset_id, from_account_id, to_account_id;

CREATE TRIGGER touch BEFORE UPDATE ON datasets FOR EACH ROW EXECUTE FUNCTION set_updated_at();
