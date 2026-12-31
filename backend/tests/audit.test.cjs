// Needs a scratch database with 017_audit_logs.sql applied: TEST_DATABASE_URL=postgresql://... node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { createPool } = require('./psqlClientAudit.cjs');
const S = require('../audit/service.cjs');
const M = require('../audit/middleware.cjs');
const { handlers } = require('../audit/routes.cjs');

const url = process.env.TEST_DATABASE_URL;
const wait = () => new Promise((r) => setTimeout(r, 300));

test('audit module', { skip: !url && 'set TEST_DATABASE_URL' }, async (t) => {
  const pool = createPool(url);
  t.after(() => pool.end());
  const all = async () => (await pool.query('SELECT * FROM audit_logs')).rows.sort((a, b) => a.id - b.id);
  const last = async () => (await all()).at(-1);
  const hit = async (mw, code, req = {}) => {
    const res = Object.assign(new EventEmitter(), { statusCode: code, writableFinished: true });
    const r = { method: 'POST', url: '/x?token=abc', params: {}, ip: '10.0.0.1', ...req };
    mw(r, res, () => {});
    res.emit('finish'); res.emit('close');
    await wait();
    return r;
  };

  await t.test('login success, failure and blocked access', async () => {
    const login = M.auditRoute(pool, 'auth.login');
    await hit(login, 200, { user: { id: 7, name: 'Asha' }, body: { password: 'hunter2' } });
    let row = await last();
    assert.deepEqual([row.status, row.category, row.investigator_name, row.ip_address], ['SUCCESS', 'AUTHENTICATION', 'Asha', '10.0.0.1']);
    assert.ok(row.created_at);
    await hit(login, 401);
    assert.equal((await last()).status, 'BLOCKED');
    await hit(login, 400);
    assert.equal((await last()).status, 'FAILED');
    assert.equal((await all()).length, 3); // one per request
  });

  await t.test('global failures, without query strings or successes', async () => {
    const global = M.auditFailures(pool);
    const before = (await all()).length;
    await hit(global, 200);
    await hit(global, 403);
    const row = await last();
    assert.deepEqual([row.action, row.status, row.metadata.path], ['auth.access_denied', 'BLOCKED', '/x']);
    await hit(global, 500);
    assert.equal((await last()).action, 'system.api_error');
    await hit(global, 401, { auditRoute: true });
    assert.equal((await all()).length, before + 2);
  });

  await t.test('transaction outcome is recorded accurately, once', async () => {
    await pool.query('CREATE TABLE IF NOT EXISTS t_cases (name text)');
    const count = async () => (await pool.query('SELECT count(*)::int AS n FROM t_cases')).rows[0].n;
    const req = { user: { id: 7, name: 'Asha' } };
    const work = (c) => c.query("INSERT INTO t_cases VALUES ('a')");
    await S.withAudit(pool, req, { action: 'case.created', resourceType: 'case' }, work);
    assert.equal((await last()).status, 'SUCCESS');
    await assert.rejects(S.withAudit(pool, req, { action: 'case.updated' }, async (c) => { await work(c); throw new Error('boom'); }), /boom/);
    assert.equal((await last()).status, 'FAILED');
    assert.equal(await count(), 1);
    const n = (await all()).length;
    await hit(M.auditRoute(pool, 'case.created'), 200, req);
    assert.equal((await all()).length, n);
  });

  await t.test('sensitive data is removed', async () => {
    await S.record(pool, { action: 'account.settings_updated', investigatorId: 8, metadata: { password: 'x', otp: '1', authToken: 't', account: '123456789012' } });
    assert.deepEqual((await last()).metadata, { password: '[redacted]', otp: '[redacted]', authToken: '[redacted]', account: '****9012' });
    assert.doesNotMatch(JSON.stringify(await all()), /hunter2|token=abc/);
  });

  await t.test('append-only', async () => {
    for (const q of ["UPDATE audit_logs SET status = 'SUCCESS'", 'DELETE FROM audit_logs', 'TRUNCATE audit_logs']) await assert.rejects(pool.query(q), /append-only/);
  });

  await t.test('list, filters, statistics, details and permissions', async () => {
    const h = handlers({ pool, canReadAll: (u) => u.id === 99, logger: { error() {} } });
    const call = async (fn, query = {}, id = 99, params = {}) => {
      const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
      await fn({ user: { id }, query, params }, res);
      return res;
    };
    const rows = await all();
    const stats = (await call(h.statistics)).body.data;
    const by = (s) => rows.filter((r) => r.status === s).length;
    assert.deepEqual([stats.totalEvents, stats.successful, stats.failed, stats.blocked], [rows.length, by('SUCCESS'), by('FAILED'), by('BLOCKED')]);
    assert.equal(stats.recentAuthenticationEvents, rows.filter((r) => r.category === 'AUTHENTICATION').length);
    const page = (await call(h.list, { limit: '2', page: '2', sort: 'asc' })).body.data;
    assert.deepEqual(page.logs.map((l) => l.id), [String(rows[2].id), String(rows[3].id)]);
    assert.equal((await call(h.list, { investigator: 'asha' })).body.data.pagination.total, rows.filter((r) => r.investigator_name === 'Asha').length);
    assert.equal((await call(h.list, { category: 'CASES', status: 'FAILED' })).body.data.pagination.total, 1);
    assert.equal((await call(h.list, { q: "' OR 1=1 --" })).body.data.pagination.total, 0);
    assert.equal((await call(h.list, { startDate: '2000-01-01', endDate: '2000-01-02' })).body.data.pagination.total, 0);
    for (const q of [{ limit: '101' }, { status: 'ok' }, { hack: '1' }, { startDate: '2026-02-30' }]) assert.equal((await call(h.list, q)).code, 400);
    assert.equal((await call(h.list, {}, 8)).body.data.pagination.total, 1);
    const id = String(rows[0].id);
    assert.equal((await call(h.detail, {}, 99, { id })).code, 200);
    assert.equal((await call(h.detail, {}, 8, { id })).code, 404);
  });

  await t.test('a failed audit write is reported', async () => {
    let line;
    await S.recordSafe({ query: async () => { throw new Error('down'); } }, { action: 'system.job_failed', status: 'FAILED' }, (l) => { line = l; });
    assert.match(line, /audit write failed/);
  });
});
