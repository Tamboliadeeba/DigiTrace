ALTER TABLE cases DROP CONSTRAINT cases_transaction_in_dataset;
ALTER TABLE cases DROP CONSTRAINT cases_transaction_needs_dataset;
ALTER TABLE cases DROP COLUMN transaction_id;
ALTER TABLE transactions DROP CONSTRAINT transactions_dataset_row_key;
