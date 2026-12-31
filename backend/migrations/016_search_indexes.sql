-- Optional. Needs permission to create pg_trgm. Check names and existing indexes first.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS idx_tx_sender_trgm ON transactions USING gin (sender_account gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_tx_receiver_trgm ON transactions USING gin (receiver_account gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_tx_ref_trgm ON transactions USING gin (transaction_id gin_trgm_ops);
