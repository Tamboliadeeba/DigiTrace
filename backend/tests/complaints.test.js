import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../src/config/env.js'; // also reads backend/.env
import { createApp } from '../src/app.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';

const url = process.env.TEST_DATABASE_URL;

describe('user complaints', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  const config = url && loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, JWT_SECRET: randomBytes(32).toString('hex') });
  const sign = (sub, role) => jwt.sign({ role }, config.jwtSecret, { subject: sub, expiresIn: '5m' });
  let admin, db, server, base, asha, ravi, boss;

  const call = async (path, { token, body, raw } = {}) => {
    const sent = raw ?? (body === undefined ? undefined : JSON.stringify(body));
    const res = await fetch(`${base}${path}`, {
      method: sent === undefined ? 'GET' : 'POST',
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(sent !== undefined && { 'Content-Type': 'application/json' }) },
      body: sent,
    });
    return { status: res.status, body: await res.json() };
  };
  const good = { title: 'UPI fraud', description: 'Synthetic test', amount: 50000.55, transactionId: 'TXN123', incidentDate: '2026-01-20',
    transactionDate: '2026-01-20', category: 'UPI Fraud', paymentMethod: 'UPI', bankName: 'HDFC Bank', recipientName: 'Test Recipient', recipientUPIId: 'test@upi',
    recipientAccountDetails: 'TEST-ACCOUNT-REF' };
  const count = async () => (await db.query('SELECT count(*)::int AS n FROM complaints')).rows[0].n;

  before(async () => {
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    await migrate(db);
    await db.query(`INSERT INTO users (name, email, password_hash)
      VALUES ('Asha', 'asha@test.invalid', 'x'), ('Ravi', 'ravi@test.invalid', 'x')`);
    [asha, ravi, boss] = [sign('USR001', 'user'), sign('USR002', 'user'), sign('INV001', 'investigator')];
    server = createApp(config, { db }).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}/api/complaints`;
  });

  after(async () => {
    server?.close();
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
  });

  test('a new user has an empty list', async () => {
    assert.deepEqual(await call('', { token: asha }), { status: 200, body: { complaints: [] } });
  });

  test('saves a complaint for the logged-in user and ignores protected fields', async () => {
    const res = await call('', { token: asha, body: { ...good, userId: 'USR002', user_id: 2, status: 'RESOLVED', assigned_investigator_id: 1, remark: 'x' } });
    assert.deepEqual(res, { status: 201, body: { complaintId: 'CMP001', status: 'SUBMITTED' } });
    const row = (await db.query('SELECT * FROM complaints')).rows[0];
    assert.equal(row.user_id, '1');
    assert.equal(row.amount, '50000.55');
    assert.equal(row.status, 'SUBMITTED');
    assert.equal(row.remark, null);
    assert.equal(row.assigned_investigator_id, null);
    assert.ok(row.created_at && row.updated_at);
    const log = (await db.query('SELECT action, entity_id FROM audit_logs')).rows;
    assert.deepEqual(log, [{ action: 'COMPLAINT_CREATED', entity_id: 'CMP001' }]);
  });

  test('accepts only the required fields, with unique IDs and newest first', async () => {
    const { title, description, amount, incidentDate } = good;
    const res = await call('', { token: asha, body: { title, description, amount, incidentDate } });
    assert.equal(res.body.complaintId, 'CMP002');
    const list = (await call('', { token: asha })).body.complaints;
    assert.deepEqual(list.map((c) => c.complaintId), ['CMP002', 'CMP001']);
    assert.equal(list[1].amount, 50000.55);
    assert.equal(list[1].incidentDate, '2026-01-20');
    assert.deepEqual(list[1].evidence, []);
  });

  test('rejects invalid input without saving it', async () => {
    const before = await count();
    const bad = [
      { title: undefined }, { title: '   ' }, { description: undefined }, { description: 'x'.repeat(5001) },
      { amount: undefined }, { amount: 0 }, { amount: -5 }, { amount: '500' }, { amount: 1.234 }, { amount: 1e13 },
      { incidentDate: undefined }, { incidentDate: '2026-02-30' }, { incidentDate: '20-01-2026' }, { incidentDate: '2999-01-01' },
      { category: 'Lottery' }, { paymentMethod: 'Cash' }, { bankName: 'Unknown Bank' }, { recipientUPIId: 'no-at-sign' }, { recipientName: 'x'.repeat(201) }, { title: 5 }, { recipient: ['a'] }, { title: 'a\u0000b' },
    ];
    for (const change of bad) {
      const res = await call('', { token: asha, body: { ...good, ...change } });
      assert.equal(res.status, 400, JSON.stringify(change).slice(0, 80));
      assert.equal(typeof res.body.error, 'string');
    }
    assert.equal((await call('', { token: asha, raw: '{bad json' })).status, 400);
    assert.equal((await call('', { token: asha, raw: '[1]' })).status, 400);
    assert.equal(await count(), before);
  });

  test('users see only their own complaints', async () => {
    assert.deepEqual((await call('', { token: ravi })).body, { complaints: [] });
    const other = await call('/CMP001', { token: ravi });
    const missing = await call('/CMP999', { token: ravi });
    assert.equal(other.status, 404);
    assert.deepEqual(other.body, missing.body);
    assert.equal((await call('/nonsense', { token: asha })).status, 404);
  });

  test('owner and investigator get the details, without internal IDs', async () => {
    for (const token of [asha, boss]) {
      const { status, body } = await call('/CMP001', { token });
      assert.equal(status, 200);
      for (const [key, value] of Object.entries(good)) assert.equal(body[key], value, key);
      assert.equal(body.userName, 'Asha');
      assert.deepEqual(body.evidence, []);
      assert.ok(!('id' in body) && !('user_id' in body));
    }
  });

  test('stores each payment field in its own column', async () => {
    const row = (await db.query(`SELECT bank_name, payment_method, recipient_name, recipient_upi_id, recipient_account_details,
      to_char(transaction_date, 'YYYY-MM-DD') AS transaction_date FROM complaints WHERE complaint_id = 'CMP001'`)).rows[0];
    assert.deepEqual(row, { bank_name: 'HDFC Bank', payment_method: 'UPI', recipient_name: 'Test Recipient',
      recipient_upi_id: 'test@upi', recipient_account_details: 'TEST-ACCOUNT-REF', transaction_date: '2026-01-20' });
  });

  test('older complaints open with nulls, and older field names still work', async () => {
    const old = (await call('/CMP002', { token: asha })).body;
    for (const key of ['bankName', 'paymentMethod', 'recipient', 'recipientName', 'recipientUPIId', 'recipientAccountDetails', 'transactionDate']) {
      assert.equal(old[key], null, key);
    }
    const { title, description, amount, incidentDate } = good;
    const { body } = await call('', { token: asha, body: { title, description, amount, incidentDate, bank: 'Axis Bank', recipient: 'old-ref' } });
    const saved = (await call(`/${body.complaintId}`, { token: asha })).body;
    assert.deepEqual([saved.bankName, saved.recipient], ['Axis Bank', 'old-ref']);
  });

  test('lists evidence metadata but not removed files', async () => {
    await db.query(`INSERT INTO evidence (complaint_id, uploaded_by, original_name, storage_key, mime_type, size_bytes, deleted_at)
      VALUES (1, 1, 'kept.pdf', 'k1', 'application/pdf', 10, NULL), (1, 1, 'removed.pdf', 'k2', 'application/pdf', 10, now())`);
    const { evidence } = (await call('/CMP001', { token: asha })).body;
    assert.deepEqual(evidence.map((e) => [e.evidenceId, e.fileName, e.size]), [['EVD001', 'kept.pdf', 10]]);
  });

  test('enforces login and role', async () => {
    assert.equal((await call('')).status, 401);
    assert.equal((await call('/CMP001')).status, 401);
    assert.equal((await call('', { body: good })).status, 401);
    assert.equal((await call('', { token: boss })).status, 403);
    assert.equal((await call('', { token: boss, body: good })).status, 403);
    assert.equal((await call('', { token: sign('USR999', 'user'), body: good })).status, 401);
  });
});
