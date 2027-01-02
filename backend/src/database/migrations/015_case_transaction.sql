-- The transaction a case is about. It must belong to the case's dataset.
ALTER TABLE transactions ADD CONSTRAINT transactions_dataset_row_key UNIQUE (dataset_id, id);
ALTER TABLE cases ADD COLUMN transaction_id BIGINT;
ALTER TABLE cases ADD CONSTRAINT cases_transaction_needs_dataset CHECK (transaction_id IS NULL OR dataset_id IS NOT NULL);
ALTER TABLE cases ADD CONSTRAINT cases_transaction_in_dataset
  FOREIGN KEY (dataset_id, transaction_id) REFERENCES transactions (dataset_id, id) ON DELETE RESTRICT;
