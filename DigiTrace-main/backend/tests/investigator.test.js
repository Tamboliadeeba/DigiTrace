import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../src/config/env.js'; // also reads backend/.env
import { createApp } from '../src/app.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';

const url = process.env.TEST_DATABASE_URL;

describe('investigator complaint review', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  const config = url && loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, JWT_SECRET: randomBytes(32).toString('hex') });
  const sign = (sub, role) => jwt.sign({ role }, config.jwtSecret, { subject: sub, expiresIn: '5m' });
  let admin, db, server, base, asha, boss;

  const call = async (path, { token = boss, method = 'GET', body } = {}) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  const patch = (id, body, token) => call(`/investigator/complaints/${id}`, { method: 'PATCH', body, token });
  const ids = async (query = '') => (await call(`/investigator/complaints${query}`)).body.complaints.map((c) => c.complaintId);
  const rows = async (sql) => (await db.query(sql)).rows;

  before(async () => {
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    await migrate(db);
    await db.query(`INSERT INTO users (name, email, password_hash)
      VALUES ('Asha', 'asha@test.invalid', 'x'), ('Ravi', 'ravi@test.invalid', 'x')`);
    await db.query(`INSERT INTO investigators (investigator_id, name, password_hash) VALUES ('INV001', 'Meera', 'x')`);
    await db.query(`INSERT INTO complaints (user_id, title, description, amount, incident_date, created_at)
      VALUES (1, 'UPI fraud', 'Synthetic', 50000, '2026-01-20', '2026-01-21'),
             (2, 'Phishing', 'Synthetic', 100, '2026-01-22', '2026-01-23')`);
    await db.query(`INSERT INTO evidence (complaint_id, uploaded_by, original_name, storage_key, mime_type, size_bytes)
      VALUES (1, 1, 'receipt.pdf', 'k1', 'application/pdf', 10)`);
    [asha, boss] = [sign('USR001', 'user'), sign('INV001', 'investigator')];
    server = createApp(config, { db }).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}/api`;
  });

  after(async () => {
    server?.close();
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
  });

  test('lists every complaint, newest first', async () => {
    const { status, body } = await call('/investigator/complaints');
    assert.equal(status, 200);
    assert.deepEqual(body.complaints.map((c) => [c.complaintId, c.userName, c.amount]),
      [['CMP002', 'Ravi', 100], ['CMP001', 'Asha', 50000]]);
  });

  test('lists the payment fields', async () => {
    const [first] = (await call('/investigator/complaints')).body.complaints;
    for (const key of ['bankName', 'paymentMethod', 'recipientName', 'recipientUPIId', 'recipientAccountDetails', 'transactionDate']) {
      assert.equal(first[key], null, key);
    }
  });

  test('allows investigators only', async () => {
    for (const [token, expected] of [[null, 401], ['bad', 401], [asha, 403]]) {
      assert.equal((await call('/investigator/complaints', { token })).status, expected);
      assert.equal((await patch('CMP001', { status: 'RESOLVED' }, token)).status, expected);
    }
  });

  test('rejects bad input and unknown complaints without saving', async () => {
    for (const body of [{}, { status: 'DONE' }, { status: 'RESOLVED', remark: 5 }, { status: 'RESOLVED', remark: 'x'.repeat(2001) }]) {
      assert.equal((await patch('CMP001', body)).status, 400);
    }
    assert.equal((await call('/investigator/complaints?status=DONE')).status, 400);
    assert.equal((await patch('CMP999', { status: 'RESOLVED' })).status, 404);
    assert.equal((await patch('nonsense', { status: 'RESOLVED' })).status, 404);
    assert.deepEqual(await rows('SELECT 1 FROM notifications'), []);
  });

  test('saves the review, history and one notification for the owner', async () => {
    const body = { status: 'UNDER_REVIEW', remark: 'Checking', investigatorId: 'INV999' };
    const res = await patch('CMP001', body);
    assert.equal(res.status, 200);
    assert.equal(res.body.complaintId, 'CMP001');
    assert.equal(res.body.status, 'UNDER_REVIEW');
    assert.equal((await patch('CMP001', body)).status, 200); // repeated request

    assert.deepEqual(await rows('SELECT status, remark, assigned_investigator_id FROM complaints WHERE id = 1'),
      [{ status: 'UNDER_REVIEW', remark: 'Checking', assigned_investigator_id: '1' }]);
    assert.deepEqual(await rows('SELECT user_id, complaint_id, message FROM notifications'),
      [{ user_id: '1', complaint_id: '1', message: 'CMP001 is under review' }]);
    const log = await rows('SELECT actor_investigator_id, entity_id, created_at FROM audit_logs');
    assert.equal(log.length, 1);
    assert.equal(log[0].actor_investigator_id, '1');
    assert.ok(log[0].created_at);
  });

  test('filters by status', async () => {
    assert.deepEqual(await ids('?status=SUBMITTED'), ['CMP002']);
    assert.deepEqual(await ids('?status=UNDER_REVIEW'), ['CMP001']);
    assert.deepEqual(await ids('?status=REJECTED'), []);
  });

  test('keeps evidence and shows details to the investigator', async () => {
    const { body } = await call('/complaints/CMP001');
    assert.equal(body.remark, 'Checking');
    assert.deepEqual(body.evidence.map((e) => e.fileName), ['receipt.pdf']);
  });

  test('does not move a reviewed complaint back to SUBMITTED', async () => {
    assert.equal((await patch('CMP001', { status: 'SUBMITTED' })).status, 400);
  });
});
