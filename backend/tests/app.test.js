import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { Router } from 'express';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { AppError } from '../src/utils/AppError.js';

const servers = [];
after(() => servers.forEach((s) => s.close()));
async function start(app) {
  const server = app.listen(0);
  servers.push(server);
  await new Promise((resolve) => server.once('listening', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}
const required = { DATABASE_URL: 'postgresql://unused', JWT_SECRET: 'x'.repeat(32) };
const config = loadConfig({ ...required, NODE_ENV: 'test' });

test('health check returns the agreed structure', async () => {
  const res = await fetch(`${await start(createApp(config))}/api/health`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.message, 'DigiTrace backend is running');
  assert.deepEqual(Object.keys(body.data), ['application', 'status', 'environment', 'timestamp']);
  assert.equal(body.data.environment, 'test');
  assert.equal(new Date(body.data.timestamp).toISOString(), body.data.timestamp);
});

test('unknown route gives a structured 404', async () => {
  const res = await fetch(`${await start(createApp(config))}/api/nope`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { success: false, message: 'Route not found', error: 'Route not found', code: 'NOT_FOUND' });
});

test('errors are handled without leaking details', async (t) => {
  t.mock.method(console, 'error', () => {});
  const routes = Router();
  routes.get('/crash', () => { throw new Error('secret detail'); });
  routes.get('/async', async () => { throw new AppError(409, 'CONFLICT', 'Already exists'); });
  routes.post('/echo', (req, res) => res.json(req.body));
  const base = await start(createApp(config, { routes }));

  const crash = await fetch(`${base}/api/crash`);
  const text = await crash.text();
  assert.equal(crash.status, 500);
  assert.doesNotMatch(text, /secret detail|at /);

  assert.equal((await fetch(`${base}/api/async`)).status, 409);

  const bad = await fetch(`${base}/api/echo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).code, 'INVALID_JSON');

  const form = await fetch(`${base}/api/echo`, { method: 'POST', body: new URLSearchParams({ a: '1' }) });
  assert.deepEqual(await form.json(), { a: '1' });
});

test('CORS allows only the configured frontend', async () => {
  const base = await start(createApp(config));
  const preflight = (origin) => fetch(`${base}/api/health`, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'authorization' } });
  const ok = await preflight('http://localhost:5173');
  assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.match(ok.headers.get('access-control-allow-headers'), /Authorization/);
  assert.equal((await preflight('http://evil.example')).headers.get('access-control-allow-origin'), null);
});

test('invalid configuration is rejected', () => {
  assert.throws(() => loadConfig({ ...required, PORT: 'abc' }), /PORT/);
  assert.throws(() => loadConfig({ ...required, NODE_ENV: 'prod' }), /NODE_ENV/);
  assert.throws(() => loadConfig({ ...required, FRONTEND_URL: '*' }), /FRONTEND_URL/);
  assert.equal(loadConfig(required).port, 5000);
  assert.throws(() => loadConfig({}), /DATABASE_URL/);
  assert.throws(() => loadConfig({ ...required, JWT_SECRET: 'short' }), /JWT_SECRET/);
  assert.throws(() => loadConfig({ ...required, JWT_EXPIRES_IN: '60' }), /JWT_EXPIRES_IN/);
});
