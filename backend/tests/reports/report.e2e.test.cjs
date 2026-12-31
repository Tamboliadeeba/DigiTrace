'use strict';
// Express -> real PostgreSQL -> running FastAPI, with STAND-IN login and tables.
// Everything lives in a temporary schema; only that schema is dropped.
// Needs: TEST_DATABASE_URL (a development database) and PYTHON_URL.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const reports = require('../../src/reports/index.cjs');

const { TEST_DATABASE_URL, PYTHON_URL } = process.env;
if (!TEST_DATABASE_URL || !PYTHON_URL) throw new Error('Set TEST_DATABASE_URL and PYTHON_URL');

const SECRET = 'test-only-secret';
const SCHEMA = `digitrace_p12_test_${process.pid}`;
let pool; let main; let created = false;
const servers = [];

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

async function listen(options = {}) {
  const service = reports.createReportService({
    repository: reports.createReportRepository(pool), pythonUrl: PYTHON_URL, ...options,
  });
  const app = express();
  app.use('/api/cases', reports.createReportRouter({
    service, authenticate, requireInvestigator, logger: { error() {} },
  }));
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  servers.push(server);
  return `http://127.0.0.1:${server.address().port}/api/cases`;
}

const INV = { role: 'investigator', investigatorId: 'INV001' };
function get(path, { user = INV, root = main } = {}) {
  const headers = user ? { Authorization: `Bearer ${jwt.sign(user, SECRET)}` } : {};
  return fetch(root + path, { headers });
}

test.before(async () => {
  pool = new Pool({ connectionString: TEST_DATABASE_URL, options: `-c search_path=${SCHEMA}` });
  await pool.query(`CREATE SCHEMA ${SCHEMA}`);
  created = true;
  await pool.query(`
    CREATE TABLE complaints (complaint_id text PRIMARY KEY, title text, amount numeric,
      status text, description text, incident_date date, email text);
    CREATE TABLE datasets (dataset_id text PRIMARY KEY, status text,
      original_filename text, file_path text, created_at timestamptz);
    CREATE TABLE transactions (dataset_id text, transaction_id text, from_account text,
      to_account text, amount numeric, "timestamp" timestamptz);
    CREATE TABLE account_results (dataset_id text, account_id text, risk_score int,
      risk_level text, reasons jsonb);
    CREATE TABLE cases (case_id text PRIMARY KEY, complaint_id text, dataset_id text,
      status text, created_by text, created_at timestamptz DEFAULT now());
    CREATE TABLE case_history (history_id serial, case_id text, action text,
      investigator_id text, remark text, created_at timestamptz DEFAULT now());

    INSERT INTO complaints VALUES ('CMP001','UPI fraud',50000,'SUBMITTED','Money sent',
      '2026-12-20','private@example.com');
    INSERT INTO datasets VALUES
      ('DS001','COMPLETED','june.csv','/srv/secret/june.csv', now()),
      ('DS002','PROCESSING','x.csv',null, now()), ('DS003','COMPLETED','y.csv',null, now());
    INSERT INTO transactions VALUES
      ('DS001','T1','ACC_A','ACC_B',20000,'2026-12-20T10:35:00+05:30'),
      ('DS001','T2','ACC_B','ACC_C',15000,'2026-12-20T10:40:00+05:30'),
      ('DS003','OTHER','OTHER_X','OTHER_Y',1,'2026-12-20T10:40:00+05:30');
    INSERT INTO account_results VALUES
      ('DS001','ACC_A',87,'HIGH','["Rapid onward transfer"]'),
      ('DS001','ACC_B',50,'MEDIUM','[]'), ('DS001','ACC_C',10,'LOW',null),
      ('DS003','OTHER_X',99,'HIGH',null);
    INSERT INTO cases (case_id, complaint_id, dataset_id, status, created_by) VALUES
      ('CASE001','CMP001','DS001','OPEN','INV001'),
      ('CASE002','CMP001','DS002','OPEN','INV001'),
      ('CASE003','CMP404','DS001','OPEN','INV001');
    INSERT INTO case_history (case_id, action, investigator_id, remark) VALUES
      ('CASE001','CASE_CREATED','INV001',null),
      ('CASE001','REMARK_ADDED','INV001','Statements requested'),
      ('CASE002','REMARK_ADDED','INV001','OTHER CASE REMARK');`);
  main = await listen();
});

test.after(async () => {
  servers.forEach((s) => s.close());
  if (created) await pool.query(`DROP SCHEMA ${SCHEMA} CASCADE`);
  await pool.end();
});

test('downloads a PDF with safe headers, repeatedly, without changing data', async () => {
  const before = (await pool.query('SELECT * FROM case_history ORDER BY history_id')).rows;
  for (let i = 0; i < 2; i += 1) {
    const res = await get('/CASE001/report');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get('content-type'), 'application/pdf');
    assert.strictEqual(res.headers.get('content-disposition'),
      'attachment; filename="DigiTrace_CASE001_Investigation_Report.pdf"');
    assert.strictEqual(res.headers.get('cache-control'), 'private, no-store');
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.strictEqual(bytes.subarray(0, 4).toString(), '%PDF');
    if (process.env.KEEP_PDF) require('node:fs').writeFileSync(process.env.KEEP_PDF, bytes);
  }
  assert.deepStrictEqual(
    (await pool.query('SELECT * FROM case_history ORDER BY history_id')).rows, before);
});

test('error statuses', async () => {
  const expected = [
    ['/CASE001/report', { user: null }, 401],
    ['/CASE001/report', { user: { role: 'user' } }, 403],
    ['/CASE001/report', { user: { role: 'investigator' } }, 403],
    ['/CASE999/report', {}, 404],
    ['/CASE003/report', {}, 404],
    ['/CASE002/report', {}, 409],
    ['/bad%20id/report', {}, 400],
  ];
  for (const [path, options, status] of expected) {
    const res = await get(path, options);
    assert.strictEqual(res.status, status, path);
    assert.strictEqual(typeof (await res.json()).error, 'string');
  }
});

test('another investigator is blocked by the access rule', async () => {
  const root = await listen({
    canAccessCase: (user, record) => record.createdBy === user.investigatorId,
  });
  const other = { role: 'investigator', investigatorId: 'INV002' };
  assert.strictEqual((await get('/CASE001/report', { root, user: other })).status, 403);
  assert.strictEqual((await get('/CASE001/report', { root })).status, 200);
});

test('Python down gives 503 and no internal details', async () => {
  const root = await listen({ pythonUrl: 'http://127.0.0.1:1' });
  const res = await get('/CASE001/report', { root });
  assert.strictEqual(res.status, 503);
  assert.doesNotMatch((await res.json()).error, /127\.0\.0\.1|ECONN/);
});

test('missing risk results give 409', async () => {
  await pool.query("DELETE FROM account_results WHERE dataset_id = 'DS001'");
  assert.strictEqual((await get('/CASE001/report')).status, 409);
});
