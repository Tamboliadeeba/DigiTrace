// Needs an EMPTY scratch database: TEST_DATABASE_URL=postgresql://... node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createExportAudit } = require('../search/exportAudit.cjs');
const { createPool } = require('./psqlClientSearch.cjs');
const { search } = require('../search/service.cjs');
const { createExport, csvCell } = require('../search/export.cjs');
const { handlers } = require('../search/routes.cjs');
const base = require('../search/config.cjs');

const cfg = { ...base, access: 'all' };
const url = process.env.TEST_DATABASE_URL;
const schema = `
CREATE TABLE complaints (id serial, reference text, subject text, status text, user_id int, assigned_to int, created_at timestamptz, password_hash text);
CREATE TABLE cases (id serial, reference text, title text, status text, investigator_id int, created_at timestamptz);
CREATE TABLE case_history (id serial, case_id int, action text, created_at timestamptz);
CREATE TABLE alerts (id serial, title text, description text, category text, severity text, status text, case_id int, dataset_id int, assigned_to int, created_at timestamptz);
CREATE TABLE datasets (id serial, name text, file_name text, status text, uploaded_by int, uploaded_at timestamptz);
CREATE TABLE account_risk_assessments (id serial, account_id text, risk_level text, dataset_id int, created_at timestamptz);
CREATE TABLE transactions (id serial, transaction_id text, sender_account text, receiver_account text, dataset_id int, transaction_time timestamptz);
INSERT INTO complaints (reference, subject, status, user_id, assigned_to, created_at, password_hash) VALUES
 ('CMP-1','Fraud 100% loss','pending',5,7,'2026-12-01 20:00+00','SECRET'), ('CMP-2','=HYPERLINK("x"), "quoted"\nline','resolved',6,8,'2026-12-05 10:00+00','SECRET');
INSERT INTO cases (reference, title, status, investigator_id, created_at) VALUES ('CASE-1','Mule ring','open',7,'2026-12-02 10:00+00'), ('CASE-2','Other ring','closed',8,'2026-12-03 10:00+00');
INSERT INTO case_history (case_id, action, created_at) VALUES (1,'CREATED','2026-12-02 10:00+00'), (2,'CLOSED','2026-12-04 10:00+00');
INSERT INTO alerts (title, description, category, severity, status, case_id, dataset_id, assigned_to, created_at) VALUES ('High-risk account','d','risk','high','new',1,1,7,'2026-12-03 10:00+00');
INSERT INTO datasets (name, file_name, status, uploaded_by, uploaded_at) VALUES ('December','dec.csv','analysed',7,'2026-12-01 00:00+00'), ('Other','o.csv','failed',8,'2026-12-01 00:00+00');
INSERT INTO account_risk_assessments (account_id, risk_level, dataset_id, created_at) VALUES ('ACC100','low',1,'2026-12-01'), ('ACC100','high',1,'2026-12-02'), ('ACC200','high',2,'2026-12-02');
INSERT INTO transactions (transaction_id, sender_account, receiver_account, dataset_id, transaction_time) VALUES ('T1','ACC100','ACC200',1,'2026-12-01'), ('T2','ACC200','ACC300',2,'2026-12-01')`;

test('search and export', { skip: !url && 'set TEST_DATABASE_URL' }, async (t) => {
  const pool = createPool(url);
  await pool.query(schema);
  const find = (q, config = cfg, user = 7) => search(pool, config, q, user);
  const total = async (q, ...rest) => (await find(q, ...rest)).pagination.total;

  await t.test('each record type', async () => {
    assert.equal(await total({ q: 'CMP-' }), 2);
    assert.equal(await total({ q: 'ring' }), 2);
    assert.equal((await find({ q: 'High-risk' })).results[0].type, 'ALERT');
    assert.equal(await total({ q: 'dec.csv' }), 1);
    assert.equal(await total({ q: 'ACC100', type: 'account' }), 1);
    assert.equal(await total({ q: 'ACC200', type: 'transaction' }), 2);
    assert.equal(await total({ q: 'nothing-here' }), 0);
  });

  await t.test('filters, dates, pagination', async () => {
    assert.equal(await total({ type: 'case', status: 'OPEN' }), 1);
    assert.equal(await total({ type: 'alert', severity: 'high', caseId: '1' }), 1);
    assert.equal(await total({ type: 'account', riskLevel: 'low' }), 0); // latest assessment only
    assert.equal(await total({ type: 'complaint', startDate: '2026-12-02', endDate: '2026-12-02' }), 1); // 20:00Z is 2 Dec in India
    assert.equal(await total({ q: 'ring', status: 'open' }), 1);
    const p = await find({ q: 'ring', limit: '1', page: '2' });
    assert.deepEqual([p.results.length, p.pagination.totalPages], [1, 2]);
  });

  await t.test('special characters and injection', async () => {
    assert.equal(await total({ q: '0%' }), 1);
    assert.equal(await total({ q: '__' }), 0);
    assert.equal(await total({ q: "' OR 1=1 --" }), 0);
    for (const q of [{ q: 'a' }, {}, { q: 'ab', hack: '1' }, { q: 'ab', limit: '101' }, { type: 'case', severity: 'high' }, { type: 'case', startDate: '2026-02-30' }]) {
      await assert.rejects(find(q), { status: 400 });
    }
  });

  await t.test('own-records access', async () => {
    const own = { ...base, access: 'own' };
    assert.equal(await total({ q: 'ring' }, own, 8), 1);
    assert.equal(await total({ q: 'ACC', type: 'account' }, own, 7), 1);
    assert.equal(await total({ q: 'ACC', type: 'transaction' }, own, 7), 1);
    await assert.rejects(createExport(pool, own, { type: 'case', format: 'json', ids: ['2'] }, 7), { status: 404 });
    const history = await createExport(pool, own, { type: 'history', format: 'json' }, 7);
    assert.equal(history.count, 1);
  });

  await t.test('CSV and JSON', async () => {
    assert.equal(csvCell('=1+1'), `"'=1+1"`);
    assert.equal(csvCell('  @x'), `"'  @x"`);
    const csv = (await createExport(pool, cfg, { type: 'complaint', format: 'csv' }, 7)).content;
    assert.ok(csv.startsWith('\uFEFF"type","id"'));
    assert.ok(csv.includes(`"'=HYPERLINK(""x""), ""quoted""\nline"`));
    assert.doesNotMatch(csv, /SECRET/);
    const json = JSON.parse((await createExport(pool, cfg, { type: 'case', format: 'json', ids: ['1'] }, 7)).content);
    assert.deepEqual([json.count, json.records[0].reference, json.records[0].createdAt], [1, 'CASE-1', '2026-12-02T10:00:00.000Z']);
    for (const body of [{ type: 'transaction', format: 'csv' }, { type: 'case', format: 'xml' }, { type: 'case', format: 'csv', ids: ["1'"] }]) {
      await assert.rejects(createExport(pool, cfg, body, 7), { status: 400 });
    }
    await assert.rejects(createExport(pool, { ...cfg, maxExportRows: 1 }, { type: 'case', format: 'csv' }, 7), { status: 413 });
  });

  await t.test('handler audits, and sends nothing if auditing fails', async () => {
    const events = [];
    const res = () => ({ headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; }, send(b) { this.body = b; } });
    const req = { user: { id: 7, role: 'investigator' }, body: { type: 'case', format: 'csv' } };
    const ok = res();
    await handlers({ pool, config: cfg, audit: async (e) => events.push(e) }).export(req, ok);
    assert.equal(ok.code, 200);
    assert.match(ok.headers['Content-Disposition'], /digitrace-case-.*\.csv/);
    assert.deepEqual([events[0].action, events[0].metadata.count], ['export.completed', 2]);
    const blocked = res();
    await handlers({ pool, config: cfg, audit: async () => { throw new Error('down'); }, logger: { error() {} } }).export(req, blocked);
    assert.equal(blocked.code, 500);
    assert.doesNotMatch(JSON.stringify(blocked.body), /CASE-1/);
  });

  await t.test('export audit is stored', async () => {
    for (const file of ['016_export_audit.sql']) await pool.query(fs.readFileSync(path.join(__dirname, '../migrations', file), 'utf8'));
    await createExportAudit(pool)({ actorId: 7, action: 'export.completed', eventStatus: 'success', metadata: { recordType: 'case', format: 'csv', count: 2 } });
    const { rows } = await pool.query('SELECT investigator_id, record_count, status FROM export_audit_logs');
    assert.deepEqual(rows, [{ investigator_id: '7', record_count: 2, status: 'success' }]);
  });

  await t.test('100,000 transactions', async () => {
    await pool.query(`INSERT INTO transactions (transaction_id, sender_account, receiver_account, dataset_id, transaction_time)
      SELECT 'B'||g, 'S'||g, 'R'||(g % 500), 1, now() FROM generate_series(1,100000) g`);
    const start = Date.now();
    assert.equal(await total({ q: 'S99999', type: 'transaction' }), 1);
    t.diagnostic(`unindexed search took ${Date.now() - start} ms`);
  });
});
