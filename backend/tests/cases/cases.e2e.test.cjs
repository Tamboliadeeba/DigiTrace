'use strict';
// Express -> real PostgreSQL, with STAND-IN login and complaints/datasets tables.
// Everything lives in a temporary schema; only that schema is dropped.
// Needs: TEST_DATABASE_URL (use a development database).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const cases = require('../../src/cases/index.cjs');

const { TEST_DATABASE_URL } = process.env;
if (!TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL');

const SECRET = 'test-only-secret';
const SCHEMA = `digitrace_p11_test_${process.pid}`;
let pool; let server; let base; let created = false;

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
  const service = cases.createCaseService({
    repository: cases.createCaseRepository(pool), ...options,
  });
  const app = express();
  app.use('/api/cases', cases.createCaseRouter({
    service, authenticate, requireInvestigator, logger: { error() {} },
  }));
  const s = await new Promise((resolve) => { const x = app.listen(0, () => resolve(x)); });
  return { s, url: `http://127.0.0.1:${s.address().port}/api/cases` };
}

const INV1 = { role: 'investigator', investigatorId: 'INV001' };
const INV2 = { role: 'investigator', investigatorId: 'INV002' };

async function call(method, url, { user = INV1, body, raw, root = base } = {}) {
  const headers = {};
  if (user) headers.Authorization = `Bearer ${jwt.sign(user, SECRET)}`;
  if (body !== undefined || raw !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(root + url, {
    method, headers, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  return { status: res.status, body: await res.json() };
}
const create = (complaintId, datasetId, extra) => call(
  'POST', '', { body: { complaintId, datasetId }, ...extra });
const count = async (table) => Number(
  (await pool.query(`SELECT count(*) FROM ${table}`)).rows[0].count);

test.before(async () => {
  pool = new Pool({ connectionString: TEST_DATABASE_URL, options: `-c search_path=${SCHEMA}` });
  await pool.query(`CREATE SCHEMA ${SCHEMA}`);
  created = true;
  await pool.query(`
    CREATE TABLE complaints (complaint_id text PRIMARY KEY, title text,
      amount numeric, status text);
    CREATE TABLE datasets (dataset_id text PRIMARY KEY, status text);
    INSERT INTO complaints VALUES ('CMP001','UPI fraud',50000,'SUBMITTED'),
      ('CMP002','Card fraud',900,'UNDER_REVIEW');
    INSERT INTO datasets VALUES ('DS001','COMPLETED'), ('DS002','PROCESSING');`);
  await pool.query(fs.readFileSync(
    path.join(__dirname, '../../migrations/011_case_management.sql'), 'utf8'));
  const app = await listen();
  server = app.s;
  base = app.url;
});

test.after(async () => {
  server?.close();
  if (created) await pool.query(`DROP SCHEMA ${SCHEMA} CASCADE`);
  await pool.end();
});

test('rejects missing login, normal users and logins without an investigator ID', async () => {
  for (const [method, url] of [['POST', ''], ['GET', ''], ['GET', '/CASE001'], ['PATCH', '/CASE001']]) {
    assert.strictEqual((await call(method, url, { user: null })).status, 401);
    assert.strictEqual((await call(method, url, { user: { role: 'user' } })).status, 403);
  }
  assert.strictEqual((await call('GET', '', { user: { role: 'investigator' } })).status, 403);
});

test('missing complaint, missing dataset and bad input create nothing', async () => {
  assert.deepStrictEqual(await create('CMP999', 'DS001'),
    { status: 404, body: { error: 'Complaint not found' } });
  assert.deepStrictEqual(await create('CMP001', 'DS999'),
    { status: 404, body: { error: 'Dataset not found' } });
  assert.strictEqual((await create(undefined, 'DS001')).status, 400);
  assert.strictEqual((await create("x' OR '1'='1", 'DS001')).status, 400);
  assert.strictEqual((await call('POST', '', { raw: '{bad' })).status, 400);
  assert.strictEqual((await call('POST', '', { raw: '[]' })).status, 400);
  assert.strictEqual(await count('cases'), 0);
});

test('creates a case with history, using the JWT identity', async () => {
  const res = await call('POST', '', {
    body: { complaintId: 'CMP001', datasetId: 'DS001', investigatorId: 'INV999' },
  });
  assert.deepStrictEqual(res, { status: 201, body: { caseId: 'CASE001', status: 'OPEN' } });
  const { body } = await call('GET', '/CASE001');
  assert.strictEqual(body.complaintId, 'CMP001');
  assert.strictEqual(body.datasetId, 'DS001');
  assert.strictEqual(body.createdBy, 'INV001');
  assert.strictEqual(body.history.length, 1);
  assert.strictEqual(body.history[0].action, 'CASE_CREATED');
  assert.strictEqual(body.history[0].by, 'INV001');
  assert.match(body.history[0].at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+05:30$/);
});

test('duplicates are refused, including simultaneous requests', async () => {
  assert.strictEqual((await create('CMP001', 'DS001')).status, 409);
  const results = await Promise.all([1, 2, 3, 4, 5].map(() => create('CMP002', 'DS002')));
  assert.deepStrictEqual(results.map((r) => r.status).sort(), [201, 409, 409, 409, 409]);
  assert.strictEqual(await count('cases'), 2);
  assert.strictEqual(await count('case_history'), 2);
});

test('close, remark and reopen are stored in order; complaint is untouched', async () => {
  const patch = (status, remark, user) => call('PATCH', '/CASE001', { user, body: { status, remark } });
  assert.strictEqual((await patch('OPEN', 'Checking accounts')).status, 200);
  assert.deepStrictEqual(await patch('CLOSED', 'Done', INV2),
    { status: 200, body: { caseId: 'CASE001', status: 'CLOSED' } });
  assert.strictEqual((await patch('OPEN', "'); DROP TABLE cases;--")).status, 200);
  const { body } = await call('GET', '/CASE001');
  assert.strictEqual(body.status, 'OPEN');
  assert.deepStrictEqual(body.history.map((h) => [h.action, h.by, h.remark]), [
    ['CASE_CREATED', 'INV001', null],
    ['REMARK_ADDED', 'INV001', 'Checking accounts'],
    ['CASE_CLOSED', 'INV002', 'Done'],
    ['CASE_REOPENED', 'INV001', "'); DROP TABLE cases;--"],
  ]);
  assert.strictEqual(body.complaintStatus, 'SUBMITTED');
});

test('invalid updates change nothing', async () => {
  const before = await count('case_history');
  const patch = (body, url = '/CASE001') => call('PATCH', url, { body });
  assert.strictEqual((await patch({ status: 'RESOLVED' })).status, 400);
  assert.strictEqual((await patch({ remark: 'no status' })).status, 400);
  assert.strictEqual((await patch({ status: 'CLOSED', remark: 5 })).status, 400);
  assert.strictEqual((await patch({ status: 'CLOSED', remark: 'x'.repeat(2001) })).status, 400);
  assert.strictEqual((await patch({ status: 'OPEN' })).status, 409);
  assert.strictEqual((await patch({ status: 'CLOSED' }, '/CASE999')).status, 404);
  assert.strictEqual((await call('GET', '/CASE999')).status, 404);
  assert.strictEqual(await count('case_history'), before);
});

test('list is newest first, filterable and has summary fields', async () => {
  await call('PATCH', '/CASE001', { body: { status: 'CLOSED' } });
  const all = (await call('GET', '')).body.cases;
  assert.strictEqual(all.length, 2);
  assert.strictEqual(all[1].caseId, 'CASE001');
  assert.strictEqual(all[1].amount, 50000);
  assert.strictEqual(all[1].complaintTitle, 'UPI fraud');
  const closed = (await call('GET', '?status=CLOSED')).body.cases;
  assert.deepStrictEqual(closed.map((c) => c.caseId), ['CASE001']);
  assert.strictEqual((await call('GET', '?status=DONE')).status, 400);
});

test('access rules hide and block cases', async () => {
  const app = await listen({
    canAccessCase: (user, record) => record.createdBy === user.investigatorId,
  });
  const options = { user: INV2, root: app.url };
  assert.deepStrictEqual((await call('GET', '', options)).body.cases, []);
  assert.strictEqual((await call('GET', '/CASE001', options)).status, 403);
  assert.strictEqual((await call('PATCH', '/CASE001',
    { ...options, body: { status: 'OPEN' } })).status, 403);
  app.s.close();
});

test('if history cannot be saved, the case change is rolled back', async () => {
  await pool.query("ALTER TABLE case_history ADD CONSTRAINT fail CHECK (remark <> 'FAIL')");
  const res = await call('PATCH', '/CASE001', { body: { status: 'OPEN', remark: 'FAIL' } });
  assert.strictEqual(res.status, 500);
  assert.doesNotMatch(res.body.error, /constraint|case_history/i);
  assert.strictEqual((await call('GET', '/CASE001')).body.status, 'CLOSED');
  await pool.query('ALTER TABLE case_history DROP CONSTRAINT fail');
});

test('history cannot be edited, deleted or truncated', async () => {
  for (const sql of ["UPDATE case_history SET remark = 'x'", 'DELETE FROM case_history',
    'TRUNCATE case_history']) {
    await assert.rejects(pool.query(sql), /append-only/);
  }
});
