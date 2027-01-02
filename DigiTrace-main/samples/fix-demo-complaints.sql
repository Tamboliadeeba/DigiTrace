-- Optional. Only for a database that was filled by an older samples/seed-demo.mjs.
-- Points the [DEMO] complaints at transactions that exist in demo_transactions.csv.
-- Real complaints are not touched. Nothing is deleted.
-- DTX047 and DTX048 need the new 48-row file to be uploaded and analysed.
BEGIN;
UPDATE complaints SET transaction_id = CASE title
    WHEN 'Money sent to a fake KYC agent'     THEN 'DTX001'
    WHEN 'Payment request posing as a refund' THEN 'DTX002'
    WHEN 'Phishing link took money from account' THEN 'DTX003'
    WHEN 'Unknown debit from my account'      THEN 'DTX047'
    WHEN 'Online seller never delivered'      THEN 'DTX048'
  END
WHERE description LIKE '[DEMO]%' AND transaction_id LIKE 'DEMO-UPI-%'
  AND title IN ('Money sent to a fake KYC agent', 'Payment request posing as a refund',
                'Phishing link took money from account', 'Unknown debit from my account',
                'Online seller never delivered');
COMMIT;
