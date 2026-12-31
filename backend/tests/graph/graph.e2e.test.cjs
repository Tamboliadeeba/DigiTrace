'use strict';
// Express -> PostgreSQL -> FastAPI. Uses TEMPORARY stand-in auth and tables.
// All tables live in a temporary schema; only that schema is dropped afterwards.
// Needs: TEST_DATABASE_URL (use a development database) and PYTHON_URL.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const graph = require('../../src/graph/index.cjs');

const { TEST_DATABASE_URL, PYTHON_URL } = process.env;
if (!TEST_DATABASE_URL || !PYTHON_URL) throw new Error('Set TEST_DATABASE_URL and PYTHON_URL');

const SECRET = 'test-only-secret';
const HIGH = ['ACC_M', 'ACC_B', 'ACC_C'];
const quiet = { error() {} };
let pool; let server; let base; let createdSchema = false;
const TEST_SCHEMA = `digitrace_p10_test_${process.pid}`;

const authenticate = (req, res, next) => {
  try {
    req.user = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Not logged in' });
  }
};
const requireInvestigator = (req, res, next) => (
  req.user.role === 'investigator' ? next() : res.status(403).json({ error: 'Forbidden' })
);

function app(pythonUrl) {
  const service = graph.createGraphService({
    repository: graph.createGraphRepository(pool), pythonUrl,
  });
  const instance = express();
  instance.use('/api/datasets', graph.createGraphRouter({
    service, authenticate, requireInvestigator, logger: quiet,
  }));
  return instance;
}

const listen = (instance) => new Promise((resolve) => {
  const s = instance.listen(0, () => resolve(s));
});

async function get(url, role = 'investigator') {
  const headers = role ? { Authorization: `Bearer ${jwt.sign({ role }, SECRET)}` } : {};
  const res = await fetch(url.startsWith('http') ? url : base + url, { headers });
  return { status: res.status, body: await res.json() };
}

test.before(async () => {
  pool = new Pool({
    connectionString: TEST_DATABASE_URL, options: `-c search_path=${TEST_SCHEMA}`,
  });
  await pool.query(`CREATE SCHEMA ${TEST_SCHEMA}`);
  createdSchema = true;
  await pool.query(`
    CREATE TABLE datasets (dataset_id text PRIMARY KEY, status text);
    CREATE TABLE transactions (dataset_id text, transaction_id text, from_account text,
      to_account text, amount numeric, "timestamp" timestamptz,
      PRIMARY KEY (dataset_id, transaction_id));
    CREATE TABLE account_results (dataset_id text, account_id text, risk_score int,
      risk_level text, PRIMARY KEY (dataset_id, account_id));
    INSERT INTO datasets VALUES ('DS001','COMPLETED'), ('DS002','COMPLETED'),
      ('DS003','PROCESSING'), ('DS004','COMPLETED');`);

  const csv = fs.readFileSync(path.join(__dirname, '../../../samples/phase10_sample.csv'), 'utf8');
  const rows = csv.trim().split('\n').slice(1).map((line) => line.split(','));
  for (const row of rows) {
    await pool.query('INSERT INTO transactions VALUES ($1,$2,$3,$4,$5,$6)', ['DS001', ...row]);
  }
  for (const account of new Set(rows.flatMap((r) => [r[1], r[2]]))) {
    const high = HIGH.includes(account);
    await pool.query('INSERT INTO account_results VALUES ($1,$2,$3,$4)',
      ['DS001', account, high ? 80 : 10, high ? 'HIGH' : 'LOW']);
  }
  // Same transaction ID and account name in another dataset.
  await pool.query(`INSERT INTO transactions VALUES
    ('DS002','TXN001','ACC_M','ACC_Z',7,'2026-12-21T09:00:00+05:30')`);
  await pool.query(`INSERT INTO account_results VALUES
    ('DS002','ACC_M',20,'LOW'), ('DS002','ACC_Z',20,'LOW')`);
  server = await listen(app(PYTHON_URL));
  base = `http://127.0.0.1:${server.address().port}/api/datasets`;
});

test.after(async () => {
  server?.close();
  if (createdSchema) await pool.query(`DROP SCHEMA ${TEST_SCHEMA} CASCADE`);
  await pool.end();
});

test('returns the contract structure', async () => {
  const { status, body } = await get('/DS001/graph');
  assert.strictEqual(status, 200);
  assert.strictEqual(body.nodes.length, 11);
  assert.strictEqual(body.edges.length, 10);
  assert.deepStrictEqual(body.edges[0], {
    id: 'TXN001', source: 'ACC_V1', target: 'ACC_M', amount: 50000,
    timestamp: '2026-12-20T10:00:00+05:30',
  });
  assert.strictEqual(body.nodes.find((n) => n.id === 'ACC_M').riskLevel, 'HIGH');
});

test('datasets stay separate', async () => {
  const { body } = await get('/DS002/graph');
  assert.strictEqual(body.edges.length, 1);
  assert.strictEqual(body.nodes.find((n) => n.id === 'ACC_M').riskLevel, 'LOW');
});

test('new analysis results show on the next request', async () => {
  const set = (level) => pool.query(
    "UPDATE account_results SET risk_level=$1 WHERE dataset_id='DS002' AND account_id='ACC_Z'",
    [level]);
  await set('MEDIUM');
  const { body } = await get('/DS002/graph');
  assert.strictEqual(body.nodes.find((n) => n.id === 'ACC_Z').riskLevel, 'MEDIUM');
  await set('LOW');
});

test('filters reach Python', async () => {
  const { body } = await get('/DS001/graph?accountId=ACC_M&direction=in');
  assert.deepStrictEqual(body.edges.map((e) => e.id), ['TXN001', 'TXN002']);
});

test('error statuses', async () => {
  const cases = [
    ['/DS001/graph', null, 401],
    ['/DS001/graph', 'user', 403],
    ['/DS999/graph', 'investigator', 404],
    ['/DS001/graph?accountId=NOPE', 'investigator', 404],
    ['/DS003/graph', 'investigator', 409],
    ['/DS004/graph', 'investigator', 409],
    ['/bad%20id/graph', 'investigator', 400],
    ['/DS001/graph?risk=EXTREME', 'investigator', 400],
    ['/DS001/graph?direction=out', 'investigator', 400],
    ['/DS001/graph?minAmount=5&maxAmount=1', 'investigator', 400],
    ['/DS001/graph?limit=abc', 'investigator', 400],
  ];
  for (const [url, role, expected] of cases) {
    const { status, body } = await get(url, role);
    assert.strictEqual(status, expected, url);
    assert.strictEqual(typeof body.error, 'string', url);
  }
});

test('Python down gives a generic 500', async () => {
  const other = await listen(app('http://127.0.0.1:1'));
  const { status, body } = await get(
    `http://127.0.0.1:${other.address().port}/api/datasets/DS001/graph`);
  other.close();
  assert.strictEqual(status, 500);
  assert.deepStrictEqual(body, { error: 'Could not generate the network graph' });
});

test('response loads into Cytoscape.js', async () => {
  const cytoscape = require('cytoscape');
  const { body } = await get('/DS001/graph');
  const cy = cytoscape({
    headless: true,
    elements: [
      ...body.nodes.map((data) => ({ group: 'nodes', data })),
      ...body.edges.map((data) => ({ group: 'edges', data })),
    ],
  });
  assert.strictEqual(cy.nodes().length, 11);
  assert.strictEqual(cy.edges().length, 10);
  assert.strictEqual(cy.getElementById('ACC_M').outgoers('edge').length, 4);
  cy.destroy();
});
