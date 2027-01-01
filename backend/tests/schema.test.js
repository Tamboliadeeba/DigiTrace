import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import '../src/config/env.js'; // reads backend/.env
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';
import { rollback } from '../src/database/rollback.js';

const url = process.env.TEST_DATABASE_URL;

describe('database schema', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  let admin, db;

  const one = async (sql, params) => (await db.query(sql, params)).rows[0];
  const id = async (sql, params) => (await one(`${sql} RETURNING id`, params)).id;
  const fails = (code, sql, params) => assert.rejects(db.query(sql, params), { code });
  const FK = '23503', UNIQUE = '23505', CHECK = '23514', RESTRICT = '23001';
  const ids = {};

  const complaint = (user) => id(`INSERT INTO complaints (user_id, title, description, amount, incident_date)
    VALUES ($1, 'TEST', 'synthetic', 100.10, '2026-01-01')`, [user]);
  const dataset = (key) => id(`INSERT INTO datasets (name, original_filename, storage_key, uploaded_by)
    VALUES ('TEST', 't.csv', $1, $2)`, [key, ids.inv]);
  const account = (ds, ref) => id('INSERT INTO accounts (dataset_id, account_ref) VALUES ($1, $2)', [ds, ref]);

  before(async () => {
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    // Start as a Phase 02 database with existing accounts.
    await db.query(await readFile(new URL('../src/database/migrations/001_auth.sql', import.meta.url), 'utf8'));
    await db.query('CREATE TABLE schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    await db.query("INSERT INTO schema_migrations (name) VALUES ('001_auth.sql')");
    ids.user = await id("INSERT INTO users (name, email, password_hash) VALUES ('TEST A', 'a@test.invalid', 'hash-a')");
    ids.other = await id("INSERT INTO users (name, email, password_hash) VALUES ('TEST B', 'b@test.invalid', 'hash-b')");
    ids.inv = await id("INSERT INTO investigators (investigator_id, name, password_hash) VALUES ('TEST1', 'TEST', 'hash-i')");
  });

  after(async () => {
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
  });

  test('upgrades a Phase 02 database and keeps its accounts', async () => {
    assert.equal((await migrate(db)).length, 11);
    assert.deepEqual(await migrate(db), []);
    assert.deepEqual(await one('SELECT user_id, password_hash, status FROM users WHERE id = $1', [ids.user]),
      { user_id: 'USR001', password_hash: 'hash-a', status: 'ACTIVE' });
    assert.equal((await one('SELECT password_hash FROM investigators')).password_hash, 'hash-i');
  });

  test('rolls back empty tables one step at a time, then applies again', async () => {
    for (let i = 0; i < 11; i++) await rollback(db);
    await assert.rejects(rollback(db), /never dropped/);
    assert.equal((await one('SELECT count(*)::int AS n FROM users')).n, 2);
    assert.equal((await migrate(db)).length, 11);
  });

  test('complaints and evidence', async () => {
    ids.complaint = await complaint(ids.user);
    assert.equal((await one('SELECT complaint_id, amount FROM complaints')).complaint_id, 'CMP001');
    await fails(CHECK, "UPDATE complaints SET status = 'DONE'");
    await fails(FK, 'UPDATE complaints SET user_id = 9999');
    const add = `INSERT INTO evidence (complaint_id, uploaded_by, original_name, storage_key, mime_type, size_bytes)
      VALUES ($1, $2, 'a.pdf', $3, 'application/pdf', 10)`;
    await db.query(add, [ids.complaint, ids.user, 'k1']);
    await db.query(add, [ids.complaint, ids.user, 'k2']);
    await fails(FK, add, [ids.complaint, ids.other, 'k3']);
    await assert.rejects(db.query('DELETE FROM complaints'), /violates foreign key|restrict/); // error code differs between PostgreSQL versions
  });

  test('datasets, transactions and relationships', async () => {
    ids.ds = await dataset('d1');
    const ds2 = await dataset('d2');
    ids.a = await account(ids.ds, 'ACC_A');
    const b = await account(ids.ds, 'ACC_B');
    const c = await account(ds2, 'ACC_A');
    const add = `INSERT INTO transactions (dataset_id, transaction_ref, from_account_id, to_account_id, amount, occurred_at)
      VALUES ($1, $2, $3, $4, 0.10, '2026-01-01T10:00:00+05:30')`;
    await db.query(add, [ids.ds, 'T1', ids.a, b]);
    await db.query(add, [ids.ds, 'T2', ids.a, b]);
    await db.query(add, [ds2, 'T1', c, c]);
    await fails(UNIQUE, add, [ids.ds, 'T1', ids.a, b]);
    await fails(FK, add, [ids.ds, 'T3', ids.a, c]);
    assert.equal((await one('SELECT total_amount FROM account_relationships WHERE dataset_id = $1', [ids.ds])).total_amount, '0.20');
  });

  test('analysis jobs and risk results', async () => {
    const start = 'INSERT INTO analysis_jobs (dataset_id, requested_by) VALUES ($1, $2)';
    const job = await id(start, [ids.ds, ids.inv]);
    await fails(UNIQUE, start, [ids.ds, ids.inv]);
    const add = 'INSERT INTO account_risk_results (analysis_job_id, dataset_id, account_id, risk_score) VALUES ($1, $2, $3, $4)';
    for (const bad of [-1, 101]) await fails(CHECK, add, [job, ids.ds, ids.a, bad]);
    await db.query(add, [job, ids.ds, ids.a, 70]);
    assert.equal((await one('SELECT risk_level FROM account_risk_results')).risk_level, 'HIGH');
    assert.equal((await db.query('SELECT * FROM latest_account_risk')).rowCount, 0);
    await db.query("UPDATE analysis_jobs SET status = 'COMPLETED', completed_at = now()");
    assert.equal((await db.query('SELECT * FROM latest_account_risk')).rowCount, 1);
  });

  test('untrained models cannot be evaluated', async () => {
    const model = await id("INSERT INTO model_versions (version) VALUES ('test-v0')");
    await db.query('INSERT INTO model_metrics (model_version_id) VALUES ($1)', [model]);
    await fails(CHECK, 'INSERT INTO model_metrics (model_version_id, evaluated_at) VALUES ($1, now())', [model]);
  });

  test('cases keep a permanent history', async () => {
    const open = 'INSERT INTO cases (complaint_id, dataset_id, assigned_investigator_id) VALUES ($1, $2, $3)';
    const made = await id(open, [ids.complaint, ids.ds, ids.inv]);
    await fails(UNIQUE, open, [ids.complaint, ids.ds, ids.inv]);
    await fails(CHECK, "UPDATE cases SET status = 'PAUSED'");
    for (const action of ['CASE_CREATED', 'CASE_UPDATED']) {
      await db.query('INSERT INTO case_history (case_id, action, investigator_id) VALUES ($1, $2, $3)', [made, action, ids.inv]);
    }
    await fails(RESTRICT, "UPDATE case_history SET remark = 'changed'");
    await fails(RESTRICT, 'DELETE FROM case_history');
  });

  test('notifications and support stay with their owner', async () => {
    const add = "INSERT INTO notifications (user_id, investigator_id, message, complaint_id) VALUES ($1, $2, 'TEST', $3)";
    await db.query(add, [ids.user, null, ids.complaint]);
    await db.query(add, [null, ids.inv, ids.complaint]);
    await fails(FK, add, [ids.other, null, ids.complaint]);
    await fails(CHECK, add, [ids.user, ids.inv, null]);
    await fails(FK, "INSERT INTO support_requests (user_id, subject, message, complaint_id) VALUES ($1, 'T', 'T', $2)", [ids.other, ids.complaint]);
  });

  test('will not roll back a migration that holds data', async () => {
    assert.equal(await rollback(db), '012_complaint_recipient_details.sql'); // empty here
    assert.equal(await rollback(db), '011_alert_history.sql');
    assert.equal(await rollback(db), '010_default_rules.sql');
    assert.equal(await rollback(db), '009_alerts_rules.sql'); // empty here
    assert.equal(await rollback(db), '008_analysis_results.sql');
    await assert.rejects(rollback(db), /contains data/);
  });
});
