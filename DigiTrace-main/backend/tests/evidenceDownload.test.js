import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../src/config/env.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';
import { createApp } from '../src/app.js';

const url = process.env.TEST_DATABASE_URL;

describe('investigator evidence download', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  const key = `${'a'.repeat(32)}.pdf`;
  let admin, db, server, dir, config;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), 'evidence-'));
    await writeFile(join(dir, key), '%PDF-test');
    config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, JWT_SECRET: 'x'.repeat(64), EVIDENCE_STORAGE_PATH: dir,
      INTERNAL_SERVICE_SECRET: 'y'.repeat(64), PYTHON_SERVICE_URL: 'http://127.0.0.1:8000' });
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    await migrate(db);
    await db.query(`
      INSERT INTO users (name, email, password_hash) VALUES ('U', 'u@test.invalid', 'h');
      INSERT INTO complaints (user_id, title, description, amount, incident_date) VALUES (1, 'a', 'a', 5, '2026-01-01');
      INSERT INTO evidence (complaint_id, uploaded_by, original_name, storage_key, mime_type, size_bytes)
        VALUES (1, 1, 'proof.pdf', '${key}', 'application/pdf', 9);`);
    server = createApp(config, { db }).listen(0);
  });

  after(async () => {
    server?.close();
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
    await rm(dir, { recursive: true, force: true });
  });

  test('only investigators can download evidence', async () => {
    const id = (await db.query('SELECT evidence_id FROM evidence')).rows[0].evidence_id;
    const get = (role, evidence = id) => fetch(`http://localhost:${server.address().port}/api/investigator/complaints/CMP001/evidence/${evidence}`,
      { headers: { Authorization: `Bearer ${jwt.sign({ sub: 'X', role }, config.jwtSecret, { expiresIn: '5m' })}` } });
    const res = await get('investigator');
    assert.equal(res.status, 200);
    assert.equal(await res.text(), '%PDF-test');
    assert.equal((await get('user')).status, 403);
    assert.equal((await get('investigator', 'NOPE')).status, 404);

    // The first download kept a copy, so a wiped disk no longer matters.
    await rm(join(dir, key));
    const again = await get('investigator');
    assert.equal(again.headers.get('content-type'), 'application/pdf');
    assert.match(again.headers.get('content-disposition'), /proof\.pdf/);
    assert.equal(await again.text(), '%PDF-test');

    // With no copy anywhere, the message says what to do.
    await db.query('UPDATE evidence SET content = NULL');
    const lost = await get('investigator');
    assert.equal(lost.status, 404);
    assert.match((await lost.json()).error, /upload it again/);
  });
});
