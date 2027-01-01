// The analyze endpoint and job states, with a stand-in for the Python service.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../src/config/env.js'; // also reads backend/.env
import { createApp } from '../src/app.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';

const url = process.env.TEST_DATABASE_URL;

describe('dataset analysis', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  let admin, db, python, server, base, boss, asha, mode, release;

  const listen = async (s) => {
    await new Promise((resolve) => s.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${s.address().port}`;
  };
  const call = async (path, { token = boss, method = 'GET' } = {}) => {
    const res = await fetch(`${base}${path}`, { method, headers: token ? { Authorization: `Bearer ${token}` } : {} });
    return { status: res.status, body: await res.json() };
  };
  const analyze = (id = 'DS001', token) => call(`/${id}/analyze`, { method: 'POST', token });
  const settled = async () => {
    for (let i = 0; i < 100; i++) {
      const { body } = await call('/DS001');
      if (body.status !== 'PROCESSING') return body;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error('still processing');
  };
  // Answers like the Python service, once the test releases it.
  const reply = (req, res) => {
    if (req.url === '/internal/rules') return req.resume().on('end', () => res.end('{"accounts":[]}'));
    let text = '';
    req.on('data', (chunk) => { text += chunk; });
    req.on('end', async () => {
      await new Promise((resolve) => { release = resolve; });
      if (mode === 'fail') return res.writeHead(500).end('{}');
      const { datasetId, transactions } = JSON.parse(text);
      const ids = new Set(transactions.flatMap((t) => [t.from_account, t.to_account]));
      const model = { status: 'SCORED', version: 'v1', algorithm: 'IsolationForest', trainingData: 'synthetic',
        trainedAt: '2026-01-01T00:00:00Z', metrics: { precision: 0.5, recall: 1, evaluatedAt: '2026-01-02T00:00:00Z', evaluationData: 'synthetic' } };
      const summary = { totalIn: 5, totalOut: 0, incomingCount: 1, outgoingCount: 0 };
      return res.end(JSON.stringify({ datasetId, activity: {}, model, summary: { totalTransactions: transactions.length },
        accounts: [...ids].map((accountId) => ({ accountId, riskScore: 75, riskLevel: 'HIGH', reasons: ['Unusual'],
          ruleFindings: [{ code: 'HIGH_VELOCITY', reason: 'Many transactions' }], summary })) }));
    });
  };
  const finish = async () => {
    while (!release) await new Promise((resolve) => setTimeout(resolve, 20));
    release();
    release = undefined;
  };

  before(async () => {
    python = createServer(reply);
    const config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, JWT_SECRET: randomBytes(32).toString('hex'),
      PYTHON_SERVICE_URL: await listen(python), INTERNAL_SERVICE_SECRET: 's'.repeat(32) });
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    await migrate(db);
    await db.query(`INSERT INTO investigators (investigator_id, name, password_hash) VALUES ('INV001', 'Meera', 'x')`);
    await db.query(`INSERT INTO datasets (name, original_filename, storage_key, uploaded_by, row_count) VALUES ('t', 't.csv', 'k', 1, 1)`);
    await db.query(`INSERT INTO accounts (dataset_id, account_ref) VALUES (1, 'A'), (1, 'B')`);
    await db.query(`INSERT INTO transactions (dataset_id, transaction_ref, from_account_id, to_account_id, amount, occurred_at)
      VALUES (1, 'T1', 1, 2, 5, '2026-01-01T10:00:00+05:30')`);
    const sign = (sub, role) => jwt.sign({ role }, config.jwtSecret, { subject: sub, expiresIn: '5m' });
    [boss, asha] = [sign('INV001', 'investigator'), sign('USR001', 'user')];
    server = createApp(config, { db }).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}/api/datasets`;
  });

  after(async () => {
    for (const s of [server, python]) { s?.closeAllConnections(); s?.close(); }
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
  });

  test('allows investigators only and needs an existing dataset', async () => {
    assert.equal((await analyze('DS001', null)).status, 401);
    assert.equal((await analyze('DS001', asha)).status, 403);
    assert.equal((await analyze('DS999')).status, 404);
  });

  test('marks a failed run FAILED', async () => {
    mode = 'fail';
    assert.deepEqual(await analyze(), { status: 202, body: { datasetId: 'DS001', status: 'PROCESSING' } });
    assert.equal((await analyze()).status, 409);
    await finish();
    const body = await settled();
    assert.equal(body.status, 'FAILED');
    assert.match(body.errorMessage, /failed/);
  });

  test('can be run again and stores the result', async () => {
    mode = 'ok';
    assert.equal((await analyze()).status, 202);
    await finish();
    const body = await settled();
    assert.equal(body.status, 'COMPLETED');
    assert.equal(body.flaggedAccounts, 2);
    assert.deepEqual(body.summary, { totalTransactions: 1 });
    assert.equal((await db.query('SELECT * FROM analysis_results')).rowCount, 1);
    assert.equal((await db.query('SELECT * FROM account_risk_results')).rowCount, 2);
    assert.equal((await db.query('SELECT * FROM risk_explanations')).rowCount, 4);
    const res = await fetch(base.replace('/datasets', '/model/metrics'), { headers: { Authorization: `Bearer ${boss}` } });
    assert.deepEqual(await res.json(), { version: 'v1', precision: 0.5, recall: 1,
      lastTrainedAt: '2026-01-01T00:00:00.000Z', evaluationData: 'synthetic' });
    assert.equal((await db.query('SELECT * FROM datasets')).rowCount, 1);
  });
});
