-- Recipient details for complaints. Only adds nullable columns, so existing rows are not changed.
-- bank_name, payment_method and transaction_date already exist (003). The old "recipient"
-- column is kept so that earlier complaints still show what was entered.
ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS recipient_name            VARCHAR(200),
  ADD COLUMN IF NOT EXISTS recipient_upi_id          VARCHAR(100),
  ADD COLUMN IF NOT EXISTS recipient_account_details VARCHAR(200);
