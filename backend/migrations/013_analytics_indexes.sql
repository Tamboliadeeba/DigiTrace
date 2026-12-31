-- Optional. Check names against your schema, and existing indexes, before running.
CREATE INDEX IF NOT EXISTS idx_tx_dataset ON transactions (dataset_id);
CREATE INDEX IF NOT EXISTS idx_risk_latest ON account_risk_assessments (account_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_history_recent ON case_history (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_datasets_recent ON datasets (uploaded_at DESC, id DESC);
