-- Refuses to drop the columns while any complaint has data in them.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM complaints
             WHERE COALESCE(recipient_name, recipient_upi_id, recipient_account_details) IS NOT NULL) THEN
    RAISE EXCEPTION 'Not rolled back: complaints contain recipient details.';
  END IF;
END $$;
ALTER TABLE complaints
  DROP COLUMN recipient_name,
  DROP COLUMN recipient_upi_id,
  DROP COLUMN recipient_account_details;
