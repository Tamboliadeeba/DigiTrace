-- Indexes only. Check names and existing indexes first.
CREATE INDEX IF NOT EXISTS idx_tx_ds_sender ON transactions (dataset_id, sender_account, transaction_time);
CREATE INDEX IF NOT EXISTS idx_tx_ds_receiver ON transactions (dataset_id, receiver_account, transaction_time);
CREATE INDEX IF NOT EXISTS idx_risk_ds_account ON account_risk_assessments (dataset_id, account_id, created_at DESC);
