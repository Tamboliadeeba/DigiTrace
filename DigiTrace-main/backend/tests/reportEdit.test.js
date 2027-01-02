import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../src/config/env.js'; // also reads backend/.env
import { createApp } from '../src/app.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';

const url = process.env.TEST_DATABASE_URL;

describe('report editing', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  let admin, db, server, base, config;

  const open = () => createPool(url, { options: `-c search_path=${schema}` });
  const listen = async () => {
    server = createApp(config, { db }).listen(0);
    await new Promise((done) => server.once('listening', done));
    base = `http://127.0.0.1:${server.address().port}/api/cases`;
  };
  const token = (role = 'investigator', subject = 'INV001') => jwt.sign({ role }, config.jwtSecret, { subject, expiresIn: '5m' });
  const call = async (path, { method = 'GET', body, auth = token() } = {}) => {
    const res = await fetch(base + path, {
      method, body: body && JSON.stringify(body),
      headers: { ...(auth && { Authorization: `Bearer ${auth}` }), ...(body && { 'Content-Type': 'application/json' }) },
    });
    return { status: res.status, type: res.headers.get('content-type'), data: res.headers.get('content-type')?.includes('json') ? await res.json() : await res.arrayBuffer() };
  };
  const save = (caseId, body, auth) => call(`/${caseId}/report`, { method: 'PATCH', body, auth });
  const preview = async (caseId) => (await call(`/${caseId}/report/preview`)).data;

  before(async () => {
    config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, JWT_SECRET: randomBytes(32).toString('hex') });
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = open();
    await migrate(db);
    await db.query(`INSERT INTO users (name, email, password_hash) VALUES ('Asha', 'asha@test.invalid', 'x')`);
    await db.query(`INSERT INTO investigators (investigator_id, name, password_hash) VALUES ('INV001', 'Meera', 'x'), ('INV002', 'Ravi', 'x')`);
    await db.query(`INSERT INTO complaints (user_id, title, description, amount, incident_date)
      VALUES (1, 'One', 'Synthetic', 10, '2026-01-01'), (1, 'Two', 'Synthetic', 20, '2026-01-02')`);
    await db.query('INSERT INTO cases (complaint_id, assigned_investigator_id) VALUES (1, 1), (2, 1)');
    await listen();
  });

  after(async () => {
    server?.close();
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
  });

  test('only a logged-in investigator can edit', async () => {
    const body = { version: 0, remarks: 'x' };
    assert.equal((await save('CASE001', body, null)).status, 401);
    assert.equal((await save('CASE001', body, 'forged')).status, 401);
    assert.equal((await save('CASE001', body, token('user'))).status, 403);
    assert.equal((await save('CASE001', body, token('investigator', 'NOBODY'))).status, 401);
    assert.equal((await save('CASE999', body)).status, 404);
    assert.equal((await db.query('SELECT 1 FROM case_reports')).rowCount, 0);
  });

  test('rejects read-only, unknown and invalid values', async () => {
    for (const body of [
      { version: 0, riskScore: '1' }, { version: 0, caseId: 'CASE002' }, { version: 0, remarks: 5 },
      { version: 0, remarks: 'x'.repeat(5001) }, { version: 0, title: 'x'.repeat(151) }, { remarks: 'x' }, { version: 0 },
    ]) assert.equal((await save('CASE001', body)).status, 400, JSON.stringify(body).slice(0, 60));
  });

  test('saves for the right case only and records who and when', async () => {
    const res = await save('CASE001', { version: 0, remarks: '  First line\r\nSecond\u0000 line ', conclusion: 'Done' });
    assert.equal(res.status, 200);
    assert.equal(res.data.remarks, 'First line\nSecond line');
    assert.equal(res.data.revision.version, 1);
    assert.equal(res.data.revision.updatedBy, 'INV001');
    assert.ok(res.data.revision.updatedAt);
    assert.equal((await preview('CASE002')).remarks, '');
  });

  test('partial saves keep other fields; stale and repeated saves are safe', async () => {
    const edit = { version: 1, reasons: 'Reason A\nReason B' };
    const res = await save('CASE001', edit, token('investigator', 'INV002'));
    assert.equal(res.data.remarks, 'First line\nSecond line');
    assert.deepEqual(res.data.reasons, ['Reason A', 'Reason B']);
    assert.equal(res.data.revision.updatedBy, 'INV002');
    assert.equal((await save('CASE001', edit)).status, 200); // same content again
    assert.equal((await preview('CASE001')).revision.version, 2);
    assert.equal((await save('CASE001', { version: 1, reasons: 'Overwrite' })).status, 409);
    const audit = await db.query("SELECT details FROM audit_logs WHERE action = 'REPORT_EDITED' ORDER BY id");
    assert.deepEqual(audit.rows.map((r) => r.details.fields), [['remarks', 'conclusion'], ['reasons']]);
  });

  test('clearing a system field restores the generated text', async () => {
    const res = await save('CASE001', { version: 2, reasons: '' });
    assert.deepEqual(res.data.revision.edited, []);
    assert.equal(res.data.form.reasons, res.data.system.reasons);
  });

  test('survives a restart and reaches the PDF', async () => {
    server.close();
    await db.end();
    db = open();
    await listen();
    assert.equal((await preview('CASE001')).conclusion, 'Done');
    const pdf = await call('/CASE001/report');
    assert.equal(pdf.status, 200);
    assert.equal(pdf.type, 'application/pdf');
  });
});
