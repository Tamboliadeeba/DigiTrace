import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../src/config/env.js'; // also reads backend/.env
import { createApp } from '../src/app.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';

const url = process.env.TEST_DATABASE_URL;
const HEADER = 'transaction_id,from_account,to_account,amount,timestamp';
const GOOD = `${HEADER}\nTXN001,ACC_A,ACC_B,20000,2026-12-20T10:30:00+05:30\nTXN002,ACC_B,ACC_C,15000,2026-12-20T10:35:00+05:30\n`;

describe('datasets', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  const schema = `test_${randomBytes(6).toString('hex')}`;
  let admin, db, server, base, config, dir, asha, boss, other;
  const sign = (sub, role) => jwt.sign({ role }, config.jwtSecret, { subject: sub, expiresIn: '5m' });

  const send = async (path, { token = boss, body } = {}) => {
    const res = await fetch(`${base}${path}`, { method: body ? 'POST' : 'GET', body, headers: token ? { Authorization: `Bearer ${token}` } : {} });
    return { status: res.status, body: await res.json() };
  };
  const upload = (content, { name = 'data.csv', type = 'text/csv', token } = {}) => {
    const form = new FormData();
    form.append('file', new Blob([content], { type }), name);
    return send('', { token, body: form });
  };
  const count = async (table) => (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
  const files = async () => (await readdir(dir, { recursive: true })).filter((f) => f !== 'tmp');

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), 'datasets-'));
    config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, JWT_SECRET: randomBytes(32).toString('hex'),
      DATASET_STORAGE_PATH: dir, MAX_DATASET_FILE_SIZE: '2000' });
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    await migrate(db);
    await db.query(`INSERT INTO investigators (investigator_id, name, password_hash) VALUES ('INV001', 'Meera', 'x'), ('INV002', 'Kabir', 'x')`);
    [asha, boss, other] = [sign('USR001', 'user'), sign('INV001', 'investigator'), sign('INV002', 'investigator')];
    server = createApp(config, { db }).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}/api/datasets`;
  });

  after(async () => {
    server?.close();
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
    await rm(dir, { recursive: true, force: true });
  });

  test('allows investigators only', async () => {
    for (const [token, status] of [[null, 401], [asha, 403]]) {
      assert.equal((await upload(GOOD, { token })).status, status);
      assert.equal((await send('/DS001', { token })).status, status);
    }
    assert.deepEqual(await files(), []);
  });

  test('rejects bad uploads and leaves nothing behind', async () => {
    assert.equal((await upload('a,b\n1,2')).status, 400);
    assert.equal((await upload('')).status, 400);
    assert.equal((await upload(`${HEADER}\nT1,A,B,0,2026-12-20T10:30:00Z`)).status, 400);
    assert.equal((await upload(GOOD, { name: 'data.txt' })).status, 415);
    assert.equal((await upload(GOOD, { type: 'application/pdf' })).status, 415);
    assert.equal((await upload('x'.repeat(3000))).status, 413);
    assert.equal(await count('datasets'), 0);
    assert.deepEqual(await files(), []);
  });

  test('saves nothing when the database fails part way', async () => {
    await db.query(`CREATE FUNCTION fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test failure'; END $$`);
    await db.query('CREATE TRIGGER fail BEFORE INSERT ON transactions FOR EACH ROW EXECUTE FUNCTION fail()');
    const res = await upload(GOOD);
    await db.query('DROP TRIGGER fail ON transactions');
    assert.equal(res.status, 500);
    assert.equal(await count('datasets'), 0);
    assert.equal(await count('accounts'), 0);
    assert.deepEqual(await files(), []);
  });

  test('stores a valid dataset', async () => {
    const res = await upload(GOOD);
    assert.equal(res.status, 201);
    assert.match(res.body.datasetId, /^DS\d{3,}$/);
    assert.equal(res.body.rows, 2);
    assert.equal(await count('accounts'), 3);
    assert.equal(await count('transactions'), 2);
    assert.equal((await files()).length, 1);

    // Any investigator may read it.
    for (const token of [boss, other]) {
      const { status, body } = await send(`/${res.body.datasetId}`, { token });
      assert.equal(status, 200);
      assert.deepEqual([body.status, body.rows, body.fileName, body.uploadedBy, body.flaggedAccounts], ['UPLOADED', 2, 'data.csv', 'INV001', null]);
      assert.ok(body.uploadedAt && !JSON.stringify(body).includes(dir));
    }
  });

  test('returns 404 for unknown datasets', async () => {
    assert.equal((await send('/DS999')).status, 404);
    assert.equal((await send('/nonsense')).status, 404);
  });
});
