import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { loadConfig } from '../src/config/env.js'; // also reads backend/.env
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';
import { caseDetails, createCase, matchComplaint } from '../src/services/cases.js';

const url = process.env.TEST_DATABASE_URL;

describe('case linking', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  let admin, db;

  before(async () => {
    loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, JWT_SECRET: randomBytes(32).toString('hex') });
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    await migrate(db);
    await db.query(`INSERT INTO users (name, email, password_hash) VALUES ('Asha', 'asha@test.invalid', 'x')`);
    await db.query(`INSERT INTO investigators (investigator_id, name, password_hash) VALUES ('INV001', 'Meera', 'x')`);
    await db.query(`INSERT INTO complaints (user_id, title, description, amount, incident_date, transaction_id)
      VALUES (1, 'UPI fraud', 'Synthetic', 50000, '2026-01-20', 'txn001'),
             (1, 'Phishing', 'Synthetic', 100, '2026-01-22', 'NOT-IN-FILE')`);
    await db.query(`INSERT INTO datasets (uploaded_by, name, original_filename, storage_key, row_count)
      VALUES (1, 'a', 'a.csv', 'k', 1)`);
    await db.query(`INSERT INTO accounts (dataset_id, account_ref) VALUES (1, 'VICTIM'), (1, 'MULE'), (1, 'OTHER')`);
    await db.query(`INSERT INTO transactions (dataset_id, transaction_ref, from_account_id, to_account_id, amount, occurred_at)
      VALUES (1, 'TXN001', 1, 2, 50000, '2026-01-20T10:00:00Z')`);
  });

  after(async () => {
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
  });

  const make = (complaintId, extra = {}) => createCase(db, 'INV001', { complaintId, datasetId: 'DS001', ...extra });

  test("links the account that received the complaint's transaction", async () => {
    const { caseId } = await make('CMP001');
    assert.equal((await caseDetails(db, caseId)).accountReference, 'MULE');
  });

  test('asks for the account when the transaction is not in the file', async () => {
    await assert.rejects(make('CMP002'), /not in this dataset/);
    await assert.rejects(make('CMP002', { accountReference: 'NOBODY' }), /NOBODY/);
    const { caseId } = await make('CMP002', { accountReference: 'OTHER' });
    assert.equal((await caseDetails(db, caseId)).accountReference, 'OTHER');
  });

  test('finds the dataset, transaction and suspect from the complaint alone', async () => {
    await db.query(`UPDATE cases SET status = 'CLOSED', closed_at = now()`);
    const { match } = await matchComplaint(db, 'CMP001');
    assert.deepEqual([match.datasetId, match.transactionId, match.suspectAccount, match.amountMatches], ['DS001', 'TXN001', 'MULE', true]);
    const { caseId } = await createCase(db, 'INV001', { complaintId: 'CMP001' });
    const made = await caseDetails(db, caseId);
    assert.deepEqual([made.datasetId, made.accountReference], ['DS001', 'MULE']);
  });

  test('reports a transaction that is in no dataset', async () => {
    assert.equal((await matchComplaint(db, 'CMP002')).match, null);
    await assert.rejects(createCase(db, 'INV001', { complaintId: 'CMP002' }), /not in any uploaded dataset/);
    await assert.rejects(matchComplaint(db, 'CMP999'), /not found/);
  });
});
