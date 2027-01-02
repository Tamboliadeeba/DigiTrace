import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../src/config/env.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';
import { createApp } from '../src/app.js';

const require = createRequire(import.meta.url);
const { generateAlerts } = require('../src/alerts/generate.cjs');
const { buildTransactionAlerts } = require('../src/alerts/rules.cjs');
const url = process.env.TEST_DATABASE_URL;

describe('alert management', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  const config = loadConfig({
    NODE_ENV: 'test', DATABASE_URL: url, JWT_SECRET: 'x'.repeat(64),
    INTERNAL_SERVICE_SECRET: 'y'.repeat(64), PYTHON_SERVICE_URL: 'http://127.0.0.1:8000',
  });
  let admin, db, server, ids;
  const run = { datasetId: 'DS001', status: 'COMPLETED', result: { accounts: [{ accountId: 'ACC_A', riskScore: 92, riskLevel: 'HIGH', reasons: ['Test reason'] }] } };

  const call = async (path, body, role = 'investigator') => {
    const token = role && jwt.sign({ sub: 'TEST1', role }, config.jwtSecret, { expiresIn: '5m' });
    const res = await fetch(`http://localhost:${server.address().port}/api/investigator/alerts${path}`, {
      method: body ? 'PATCH' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };

  before(async () => {
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    await migrate(db);
    await db.query("INSERT INTO investigators (investigator_id, name, password_hash) VALUES ('TEST1', 'Test Investigator', 'h')");
    await generateAlerts(db, run);
    server = createApp(config, { db }).listen(0);
    ids = (await call('')).body.alerts.map((a) => a.id);
  });

  after(async () => {
    server?.close();
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
  });

  test('same event does not create duplicates', async () => {
    assert.equal((await generateAlerts(db, run)).created, 0);
  });

  test('completion, failure and suspicious transaction events', async () => {
    assert.equal((await generateAlerts(db, { datasetId: 'DS002', status: 'FAILED', jobId: 1, error: 'Bad file' })).created, 1);
    const flagged = {
      datasetId: 'DS001', transactions: [{ transaction_id: 'T1', amount: 90000 }],
      accounts: [{ accountId: 'ACC_A', ruleAssessment: { triggered: [{ ruleId: 'BR001', severity: 'MEDIUM', explanation: 'High', transactionIds: ['T1'] }] } }],
    };
    assert.equal((await generateAlerts(db, flagged, undefined, buildTransactionAlerts)).created, 1);
    assert.equal((await generateAlerts(db, flagged, undefined, buildTransactionAlerts)).created, 0);
  });

  test('updates need a remark, a valid status and an investigator', async () => {
    const path = `/${ids[0]}/status`;
    assert.equal((await call(path, { status: 'ACKNOWLEDGED', remarks: '  ' })).status, 400);
    assert.equal((await call(path, { status: 'WRONG', remarks: 'r' })).status, 400);
    assert.equal((await call('/999999/status', { status: 'ACKNOWLEDGED', remarks: 'r' })).status, 404);
    assert.equal((await call('/abc')).status, 400);
    assert.equal((await call(path, { status: 'ACKNOWLEDGED', remarks: 'r' }, 'user')).status, 403);
    assert.equal((await call(path, { status: 'ACKNOWLEDGED', remarks: 'r' }, null)).status, 401);
  });

  test('status changes persist and append history', async () => {
    const [first, second] = ids;
    for (const status of ['ACKNOWLEDGED', 'UNDER_INVESTIGATION', 'RESOLVED']) {
      assert.equal((await call(`/${first}/status`, { status, remarks: `to ${status}` })).status, 200);
    }
    assert.equal((await call(`/${second}/status`, { status: 'DISMISSED', remarks: 'false alarm' })).status, 200);
    const { body } = await call(`/${first}`);
    assert.equal(body.status, 'RESOLVED');
    assert.deepEqual(body.history.map((h) => h.newValue), ['RESOLVED', 'UNDER_INVESTIGATION', 'ACKNOWLEDGED', 'NEW']);
    assert.equal(body.history[0].investigatorName, 'Test Investigator');
    assert.ok(body.history[0].at);
    await assert.rejects(db.query("UPDATE alert_history SET remarks = 'x'"));
    await assert.rejects(db.query('DELETE FROM alert_history'));
  });
});
