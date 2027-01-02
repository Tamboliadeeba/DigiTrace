import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';

const url = process.env.TEST_DATABASE_URL;
const PDF = Buffer.from('%PDF-1.4 synthetic');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('synthetic')]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]);

describe('evidence', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  let admin, db, server, base, dir, config, asha, ravi, boss;

  const sign = (sub, role) => jwt.sign({ role }, config.jwtSecret, { subject: sub, expiresIn: '5m' });
  const call = async (path, { token, method = 'GET', body } = {}) => {
    const res = await fetch(`${base}${path}`, { method, headers: token ? { Authorization: `Bearer ${token}` } : {}, body });
    return { status: res.status, body: await res.json() };
  };
  const upload = (name, type, data, { token = asha, complaint = 'CMP001', description } = {}) => {
    const form = new FormData();
    form.append('file', new Blob([data], { type }), name);
    if (description) form.append('description', description);
    return call(`/${complaint}/evidence`, { token, method: 'POST', body: form });
  };
  const remove = (complaint, evidence, token = asha) => call(`/${complaint}/evidence/${evidence}`, { token, method: 'DELETE' });
  const files = async () => (await readdir(dir).catch(() => [])).length;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), 'evidence-'));
    config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, JWT_SECRET: randomBytes(32).toString('hex'), EVIDENCE_STORAGE_PATH: dir });
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    await migrate(db);
    await db.query(`INSERT INTO users (name, email, password_hash) VALUES ('Asha', 'a@test.invalid', 'x'), ('Ravi', 'r@test.invalid', 'x')`);
    await db.query(`INSERT INTO complaints (user_id, title, description, amount, incident_date)
      VALUES (1, 'T', 'D', 1, '2026-01-01'), (1, 'T', 'D', 1, '2026-01-01'), (2, 'T', 'D', 1, '2026-01-01')`);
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
    await rm(dir, { recursive: true, force: true });
  });

  test('stores PDF, PNG and JPG files with their metadata', async () => {
    const first = await upload('receipt.pdf', 'application/pdf', PDF, { description: 'Bank receipt' });
    assert.equal(first.status, 201);
    const { uploadedAt, ...rest } = first.body;
    assert.ok(uploadedAt);
    assert.deepEqual(rest, { evidenceId: 'EVD001', fileName: 'receipt.pdf', fileType: 'application/pdf', size: PDF.length, description: 'Bank receipt' });
    assert.equal((await upload('shot.png', 'image/png', PNG)).status, 201);
    assert.equal((await upload('../../रसीद.JPEG', 'image/jpeg', JPG)).body.fileName, 'रसीद.JPEG');
    const rows = (await db.query('SELECT * FROM evidence ORDER BY id')).rows;
    assert.deepEqual(rows.map((r) => [r.complaint_id, r.uploaded_by, r.size_bytes]), [['1', '1', PDF.length], ['1', '1', PNG.length], ['1', '1', JPG.length]]);
    for (const row of rows) assert.match(row.storage_key, /^[a-f0-9]{32}\.(pdf|png|jpg)$/);
    assert.deepEqual(await readFile(join(dir, rows[0].storage_key)), PDF);
    assert.equal(await files(), 3);
  });

  test('rejects bad files without storing anything', async () => {
    const cases = [
      [400, 'virus.exe', 'application/octet-stream', Buffer.from('MZ')],
      [400, 'page.html', 'text/html', Buffer.from('<script>')],
      [400, 'fake.pdf', 'application/pdf', Buffer.from('MZ not a pdf')],
      [400, 'wrong.png', 'image/png', PDF],
      [400, 'type.pdf', 'text/html', PDF],
      [400, 'empty.pdf', 'application/pdf', Buffer.alloc(0)],
      [413, 'big.pdf', 'application/pdf', Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)])],
    ];
    for (const [status, name, type, data] of cases) assert.equal((await upload(name, type, data)).status, status, name);
    const two = new FormData();
    two.append('file', new Blob([PDF]), 'a.pdf');
    two.append('file', new Blob([PDF]), 'b.pdf');
    assert.equal((await call('/CMP001/evidence', { token: asha, method: 'POST', body: two })).status, 400);
    assert.equal((await call('/CMP001/evidence', { token: asha, method: 'POST', body: '{}' })).status, 400);
    assert.equal(await files(), 3);
  });

  test('only the owner can upload', async () => {
    const send = (options) => upload('a.pdf', 'application/pdf', PDF, options);
    assert.equal((await send({ token: null })).status, 401);
    assert.equal((await send({ token: boss })).status, 403);
    assert.equal((await send({ token: ravi })).status, 404);
    assert.equal((await send({ complaint: 'CMP999' })).status, 404);
    assert.equal(await files(), 3);
  });

  test('details show metadata to the owner and investigator only, with no paths', async () => {
    for (const token of [asha, boss]) {
      const { body } = await call('/CMP001', { token });
      assert.equal(body.evidence.length, 3);
      assert.doesNotMatch(JSON.stringify(body), /storage|[a-f0-9]{32}/);
    }
    assert.equal((await call('/CMP001', { token: ravi })).status, 404);
    assert.deepEqual((await call('/CMP002', { token: asha })).body.evidence, []);
  });

  test('files are not served', async () => {
    const [name] = await readdir(dir);
    for (const path of [`/CMP001/evidence/EVD001`, `/../../storage/evidence/${name}`]) {
      assert.equal((await call(path, { token: asha })).status, 404);
    }
  });

  test('refuses deletes that are not allowed', async () => {
    assert.equal((await remove('CMP001', 'EVD001', null)).status, 401);
    assert.equal((await remove('CMP001', 'EVD001', boss)).status, 403);
    assert.equal((await remove('CMP001', 'EVD001', ravi)).status, 404);
    assert.equal((await remove('CMP003', 'EVD001', ravi)).status, 404);
    assert.equal((await remove('CMP002', 'EVD001')).status, 404);
    assert.equal((await remove('CMP001', 'EVD999')).status, 404);
    assert.equal((await remove('CMP001', '..%2F..%2Fserver.js')).status, 404);
    assert.equal(await files(), 3);
  });

  test('deletes the file but keeps a record of it', async () => {
    assert.deepEqual(await remove('CMP001', 'EVD001'), { status: 200, body: { deleted: true } });
    assert.equal(await files(), 2);
    assert.ok((await db.query("SELECT deleted_at FROM evidence WHERE evidence_id = 'EVD001'")).rows[0].deleted_at);
    assert.equal((await call('/CMP001', { token: asha })).body.evidence.length, 2);
    assert.equal((await remove('CMP001', 'EVD001')).status, 404);
    const actions = (await db.query("SELECT action FROM audit_logs WHERE entity_id = 'EVD001' ORDER BY id")).rows.map((r) => r.action);
    assert.deepEqual(actions, ['EVIDENCE_UPLOADED', 'EVIDENCE_DELETED']);
  });

  test('keeps evidence once the investigation starts', async () => {
    await db.query("UPDATE complaints SET status = 'UNDER_REVIEW' WHERE complaint_id = 'CMP001'");
    assert.equal((await remove('CMP001', 'EVD002')).status, 409);
    assert.equal(await files(), 2);
    assert.equal((await upload('more.pdf', 'application/pdf', PDF)).status, 201);
  });

  test('locks deletion by status and case, even through a direct request', async () => {
    const { evidenceId } = (await upload('proof.pdf', 'application/pdf', PDF, { complaint: 'CMP002' })).body;
    const stored = await files();
    for (const [status, reason] of [['UNDER_REVIEW', /under review/], ['RESOLVED', /is resolved/], ['REJECTED', /was rejected/]]) {
      await db.query('UPDATE complaints SET status = $1 WHERE complaint_id = $2', [status, 'CMP002']);
      assert.match((await call('/CMP002', { token: asha })).body.evidenceLock, reason);
      const res = await remove('CMP002', evidenceId);
      assert.equal(res.status, 409, status);
      assert.equal(res.body.code, 'EVIDENCE_LOCKED');
      assert.match(res.body.error, reason);
    }
    assert.equal(await files(), stored);
    assert.equal((await db.query('SELECT deleted_at FROM evidence WHERE evidence_id = $1', [evidenceId])).rows[0].deleted_at, null);
    await db.query("UPDATE complaints SET status = 'RESOLVED' WHERE complaint_id = 'CMP002'");
    const download = await fetch(base.replace('/complaints', `/investigator/complaints/CMP002/evidence/${evidenceId}`), { headers: { Authorization: `Bearer ${boss}` } });
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), PDF);
  });

  test('refuses a delete if the complaint is resolved while the request waits', async () => {
    await db.query("UPDATE complaints SET status = 'SUBMITTED' WHERE complaint_id = 'CMP002'");
    const { evidenceId } = (await upload('late.pdf', 'application/pdf', PDF, { complaint: 'CMP002' })).body;
    assert.equal((await call('/CMP002', { token: asha })).body.evidenceLock, null);
    const client = await db.connect();
    await client.query('BEGIN');
    await client.query("UPDATE complaints SET status = 'RESOLVED' WHERE complaint_id = 'CMP002'");
    let done = false;
    const pending = remove('CMP002', evidenceId).finally(() => { done = true; });
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(done, false);
    await client.query('COMMIT');
    client.release();
    assert.equal((await pending).status, 409);
  });

  test('removes the file if the database save fails', async () => {
    await db.query('ALTER TABLE evidence ADD CONSTRAINT test_fail CHECK (false) NOT VALID');
    const before = await files();
    const log = console.error;
    console.error = () => {};
    const res = await upload('a.pdf', 'application/pdf', PDF);
    console.error = log;
    assert.equal(res.status, 500);
    assert.equal(await files(), before);
  });
});
