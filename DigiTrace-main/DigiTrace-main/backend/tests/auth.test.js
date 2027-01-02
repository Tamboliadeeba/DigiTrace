import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../src/config/env.js'; // also reads backend/.env
import { createApp } from '../src/app.js';
import { apiRoutes } from '../src/routes/index.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';
import { createInvestigator } from '../src/services/auth.js';
import { requireAuth, requireRole } from '../src/middleware/authMiddleware.js';

const url = process.env.TEST_DATABASE_URL;

describe('authentication', { skip: !url && 'TEST_DATABASE_URL is not set' }, () => {
  // Everything happens in a throwaway schema, which is the only thing removed afterwards.
  const schema = `test_${randomBytes(6).toString('hex')}`;
  const config = url && loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, JWT_SECRET: randomBytes(32).toString('hex') });
  const tokens = {};
  let admin, db, server, base;

  const post = async (path, body) => {
    const res = await fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  };
  const get = async (path, authorization) => {
    const res = await fetch(`${base}${path}`, { headers: authorization ? { Authorization: authorization } : {} });
    return { status: res.status, body: await res.json() };
  };

  before(async () => {
    admin = createPool(url);
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = createPool(url, { options: `-c search_path=${schema}` });
    await migrate(db);
    // Protected routes that exist only in tests.
    const routes = Router();
    routes.use(apiRoutes(config, db));
    for (const role of ['user', 'investigator']) {
      routes.all(`/only-${role}`, requireAuth(config), requireRole(role), (req, res) => res.json(req.user));
    }
    server = createApp(config, { db, routes }).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}/api`;
  });

  after(async () => {
    server?.close();
    await db?.end();
    await admin?.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin?.end();
  });

  const asha = { name: 'Asha', email: 'asha@example.com', password: 'password123' };

  test('running migrations again changes nothing', async () => assert.deepEqual(await migrate(db), []));

  test('registers a user and stores only a bcrypt hash', async () => {
    const res = await post('/auth/register', { ...asha, email: ' Asha@Example.com ', role: 'investigator', investigatorId: 'HACK1' });
    assert.deepEqual(res, { status: 201, body: { userId: 'USR001' } });
    const { rows } = await db.query('SELECT * FROM users');
    assert.equal(rows[0].email, asha.email);
    assert.match(rows[0].password_hash, /^\$2[aby]\$12\$/);
    assert.ok(!JSON.stringify(rows).includes(asha.password));
    assert.equal((await db.query('SELECT count(*)::int AS n FROM investigators')).rows[0].n, 0);
  });

  test('rejects duplicates and bad input', async () => {
    assert.equal((await post('/auth/register', { ...asha, email: 'ASHA@example.com' })).status, 409);
    for (const bad of [{}, { ...asha, email: 'nope' }, { ...asha, password: 'short1' }, { ...asha, password: 'lettersonly' }, { ...asha, password: 'a1'.repeat(37) }, { ...asha, name: 5 }]) {
      const res = await post('/auth/register', bad);
      assert.equal(res.status, 400);
      assert.equal(typeof res.body.error, 'string');
    }
  });

  test('logs in a user', async () => {
    const res = await post('/auth/login', { email: 'Asha@example.com', password: asha.password, role: 'investigator' });
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(res.body), ['token', 'role', 'name']);
    assert.equal(res.body.role, 'user');
    const claims = jwt.verify(res.body.token, config.jwtSecret);
    assert.equal(claims.sub, 'USR001');
    assert.equal(claims.exp - claims.iat, 86400);
    tokens.user = res.body.token;
  });

  test('wrong password and unknown account look the same', async () => {
    const wrong = await post('/auth/login', { email: asha.email, password: 'wrongpass1' });
    const unknown = await post('/auth/login', { email: 'nobody@example.com', password: 'wrongpass1' });
    assert.equal(wrong.status, 401);
    assert.deepEqual(wrong, unknown);
    assert.equal((await post('/auth/login', { email: asha.email })).status, 400);
    assert.equal((await post('/auth/login', { email: asha.email, investigatorId: 'INV001', password: 'x' })).status, 400);
  });

  test('provisions and logs in an investigator', async () => {
    const input = { investigatorId: 'inv001', name: 'Test Investigator', password: 'testpass123' };
    assert.equal(await createInvestigator(db, input), 'INV001');
    await assert.rejects(createInvestigator(db, input), { status: 409 });
    const res = await post('/auth/login', { investigatorId: 'INV001', password: input.password });
    assert.equal(res.body.role, 'investigator');
    assert.equal(res.body.name, 'Test Investigator');
    tokens.investigator = res.body.token;
    assert.equal((await post('/auth/login', { investigatorId: 'INV001', password: 'wrongpass1' })).status, 401);
  });

  test('enforces roles', async () => {
    assert.equal((await get('/only-investigator', `Bearer ${tokens.investigator}`)).status, 200);
    assert.equal((await get('/only-investigator', `Bearer ${tokens.user}`)).status, 403);
    assert.equal((await get('/only-user', `Bearer ${tokens.investigator}`)).status, 403);
    assert.equal((await get('/only-investigator')).status, 401);
    const res = await fetch(`${base}/only-investigator`, { method: 'POST', headers: { Authorization: `Bearer ${tokens.user}`, 'Content-Type': 'application/json' }, body: '{"role":"investigator"}' });
    assert.equal(res.status, 403);
  });

  test('rejects missing, malformed, forged and expired tokens', async () => {
    const forged = jwt.sign({ role: 'investigator' }, 'y'.repeat(32), { subject: 'INV001', expiresIn: '1h' });
    const unsigned = jwt.sign({ role: 'investigator' }, '', { algorithm: 'none', subject: 'INV001', expiresIn: '1h' });
    const expired = jwt.sign({ role: 'user', exp: Math.floor(Date.now() / 1000) - 10 }, config.jwtSecret, { subject: 'USR001' });
    for (const header of [undefined, 'Bearer', 'Bearer abc', `Token ${tokens.user}`, `Bearer ${forged}`, `Bearer ${unsigned}`]) {
      assert.equal((await get('/only-user', header)).status, 401);
    }
    assert.equal((await get('/only-user', `Bearer ${expired}`)).body.code, 'TOKEN_EXPIRED');
  });

  test('the provisioning script works and does not print the password', () => {
    const run = spawnSync('node', [fileURLToPath(new URL('../scripts/create-investigator.js', import.meta.url))], {
      input: 'INV002\nScript User\nscriptpass123\nscriptpass123\n', encoding: 'utf8',
      env: { ...process.env, DATABASE_URL: `${url}${url.includes('?') ? '&' : '?'}options=-c%20search_path%3D${schema}`, JWT_SECRET: 'z'.repeat(32) },
    });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /Created investigator INV002/);
    assert.doesNotMatch(run.stdout + run.stderr, /scriptpass123/);
  });

  // Keep last: it uses up this address's allowance.
  test('limits repeated failed logins', async () => {
    let status;
    for (let i = 0; i < 11; i += 1) ({ status } = await post('/auth/login', { email: asha.email, password: 'wrongpass1' }));
    assert.equal(status, 429);
  });
});
