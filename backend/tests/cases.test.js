import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';
import { caseDetails, createCase } from '../src/services/cases.js';

const url = process.env.TEST_DATABASE_URL;

describe('case linking and final score', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  let admin, db;

  before(async () => {
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    await migrate(db);
    await db.query(`
      INSERT INTO users (name, email, password_hash) VALUES ('U', 'u@test.invalid', 'h');
      INSERT INTO investigators (investigator_id, name, password_hash) VALUES ('INV001', 'I', 'h');
      INSERT INTO datasets (name, original_filename, storage_key, uploaded_by) VALUES ('t', 't.csv', 'k', 1);
      INSERT INTO accounts (dataset_id, account_ref) VALUES (1, 'A'), (1, 'B'), (1, 'C');
      INSERT INTO transactions (dataset_id, transaction_ref, from_account_id, to_account_id, amount, occurred_at)
        VALUES (1, 'T1', 1, 2, 5, now());
      INSERT INTO complaints (user_id, title, description, amount, incident_date, transaction_id)
        VALUES (1, 'a', 'a', 5, '2026-01-01', 'T1'), (1, 'b', 'b', 5, '2026-01-01', 'MISSING');`);
  });

  after(async () => {
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
  });

  const open = (complaintId, accountReference) => createCase(db, 'INV001', { complaintId, datasetId: 'DS001', accountReference });

  test('the receiver of the complaint transaction is the suspect', async () => {
    const { caseId } = await open('CMP001', 'C');
    const made = await caseDetails(db, caseId);
    assert.equal(made.accountReference, 'B');
    assert.equal(made.suspectSource, 'COMPLAINT_TRANSACTION');
  });

  test('a missing transaction needs a manual choice, which is recorded', async () => {
    await assert.rejects(open('CMP002'), { code: 'TRANSACTION_NOT_FOUND' });
    const { caseId } = await open('CMP002', 'C');
    const made = await caseDetails(db, caseId);
    assert.equal(made.accountReference, 'C');
    assert.equal(made.suspectSource, 'MANUAL');
    assert.match(made.history[0].remark, /manually/);
  });

  test('the rule-adjusted score is the score of the latest run', async () => {
    await db.query(`
      INSERT INTO analysis_jobs (dataset_id, requested_by, status, completed_at) VALUES (1, 1, 'COMPLETED', now());
      INSERT INTO account_risk_results (analysis_job_id, dataset_id, account_id, risk_score) VALUES (1, 1, 2, 49);
      INSERT INTO rule_evaluation_results (dataset_id, account_id, ml_score, ml_level, combined_score, combined_level)
        VALUES ('DS001', 'B', 49, 'MEDIUM', 75, 'HIGH');`);
    const { rows } = await db.query('SELECT risk_score, risk_level FROM latest_account_risk WHERE account_id = 2');
    assert.deepEqual(rows[0], { risk_score: 75, risk_level: 'HIGH' });
  });
});
