// Needs an EMPTY scratch database: TEST_DATABASE_URL=postgresql://... node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { createPool } = require('./psqlClientAccounts.cjs');
const { createAccountService, accountRef } = require('../accounts/service.cjs');
const { handlers } = require('../accounts/routes.cjs');
const base = require('../accounts/config.cjs');

const url = process.env.TEST_DATABASE_URL;
const schema = [
  'CREATE TABLE datasets (id serial, uploaded_by int)',
  'CREATE TABLE transactions (id serial, transaction_id text, dataset_id int, sender_account text, receiver_account text, amount numeric(14,2), transaction_time timestamptz)',
  'CREATE TABLE account_risk_assessments (id serial, dataset_id int, account_id text, risk_score numeric, risk_level text, model_version text, created_at timestamptz)',
  'CREATE TABLE business_rule_findings (dataset_id int, account_id text, title text, severity text, transaction_ids text[], observed text, explanation text, detected_at timestamptz)',
  'CREATE TABLE cases (id int, status text, investigator_id int)',
  'CREATE TABLE case_accounts (case_id int, dataset_id int, account_id text, linked_at timestamptz)',
  'CREATE TABLE case_history (case_id int, action text, remark text, created_at timestamptz)',
  'CREATE TABLE complaints (id int, status text)',
  'CREATE TABLE complaint_accounts (complaint_id int, dataset_id int, account_id text)',
  'CREATE TABLE audit_logs (action text, investigator_id text, investigator_name text, status text, resource_type text, resource_id text, created_at timestamptz default now())',
  'INSERT INTO datasets (uploaded_by) VALUES (7), (8)',
  `INSERT INTO transactions (transaction_id, dataset_id, sender_account, receiver_account, amount, transaction_time) VALUES
    ('T1',1,'A','B',100,'2026-12-01 20:00+00'), ('T2',1,'C','A',500,'2026-12-03 10:00+00'), ('T3',1,'A','B',50,'2026-12-04 10:00+00'), ('T9',2,'A','Z',999,'2026-12-05 10:00+00')`,
  `INSERT INTO account_risk_assessments (dataset_id, account_id, risk_score, risk_level, model_version, created_at) VALUES
    (1,'A',30,'low','v1','2026-12-01'), (1,'A',85,'high','v2','2026-12-05'), (1,'B',50,'medium','v2','2026-12-05')`,
  `INSERT INTO business_rule_findings VALUES (1,'A','Rapid distribution','high','{T3}','2 transfers','Funds moved quickly','2026-12-05')`,
  "INSERT INTO cases VALUES (1,'open',7), (2,'closed',8)",
  "INSERT INTO case_accounts VALUES (1,1,'A',now()), (2,1,'A',now())",
  "INSERT INTO case_history VALUES (1,'CREATED','note',now()), (2,'CLOSED','other',now())",
  "INSERT INTO complaints VALUES (4,'pending')",
  "INSERT INTO complaint_accounts VALUES (4,1,'A')",
];

test('account intelligence', { skip: !url && 'set TEST_DATABASE_URL' }, async (t) => {
  const pool = createPool(url);
  t.after(() => pool.end());
  for (const s of schema) await pool.query(s);
  const me = { id: 7, name: 'Asha' };
  const all = createAccountService(pool, { ...base, access: 'all' });
  const own = createAccountService(pool, { ...base, access: 'own' });
  const at = { datasetId: '1' };

  await t.test('directory and statistics', async () => {
    const s = await all.statistics(me, at);
    assert.deepEqual([s.totalAccounts, s.analysedAccounts, s.high, s.medium, s.low, s.accountsWithRules, s.accountsWithCases], [3, 2, 1, 1, 0, 1, 1]);
    const top = (await all.list(me, { ...at, sort: 'riskScore' })).accounts[0];
    assert.deepEqual([top.accountId, top.riskScore, top.riskLevel, top.transactions, top.triggeredRules, top.activity], ['A', 85, 'HIGH', 3, 1, 'both']);
    for (const [filter, n] of [[{ riskLevel: 'MEDIUM' }, 1], [{ minScore: '60' }, 1], [{ activity: 'outgoing_only' }, 1], [{ hasRules: 'true' }, 1], [{ caseStatus: 'open' }, 1], [{ q: '%' }, 0], [{ limit: '1', page: '2' }, 3]]) {
      assert.equal((await all.list(me, { ...at, ...filter })).pagination.total, n, JSON.stringify(filter));
    }
  });

  await t.test('overview, per dataset', async () => {
    const o = await all.overview(me, 'A', at);
    const s = o.summary;
    assert.deepEqual([s.totalTransactions, s.incomingCount, s.outgoingCount, s.incomingAmount, s.outgoingAmount, s.averageAmount, s.largestAmount], [3, 1, 2, 500, 150, 216.67, 500]);
    assert.equal(o.activity[0].date, '2026-12-02');
    assert.deepEqual([o.riskAssessment.ml.riskScore, o.riskAssessment.ml.modelVersion, o.riskAssessment.highestRuleSeverity], [85, 'v2', 'high']);
    assert.equal(o.relatedCases.length, 2);
    assert.deepEqual(o.relatedComplaints, [{ complaintId: '4', status: 'pending' }]);
  });

  await t.test('transactions', async () => {
    const out = await all.transactions(me, 'A', { ...at, direction: 'outgoing', sort: 'amount', order: 'asc' });
    assert.deepEqual(out.transactions.map((x) => [x.transactionId, x.direction]), [['T3', 'outgoing'], ['T1', 'outgoing']]);
    assert.equal(out.transactions[0].riskIndicators[0].title, 'Rapid distribution');
    for (const [filter, n] of [[{ minAmount: '100', maxAmount: '200' }, 1], [{ startDate: '2026-12-02', endDate: '2026-12-02' }, 1], [{ counterparty: 'C' }, 1], [{ q: 'T2' }, 1]]) {
      assert.equal((await all.transactions(me, 'A', { ...at, ...filter })).pagination.total, n, JSON.stringify(filter));
    }
    await assert.rejects(all.transactions(me, 'A', { ...at, sort: 'id; DROP' }), { status: 400 });
  });

  await t.test('relationships and history', async () => {
    const g = await all.relationships(me, 'A', at);
    assert.equal(g.nodes.length, 3);
    const e = g.edges.find((x) => x.data.target === 'B').data;
    assert.deepEqual([e.direction, e.transactionCount, e.totalAmount], ['outgoing', 2, 150]);
    await pool.query(`INSERT INTO audit_logs (action, investigator_id, investigator_name, status, resource_type, resource_id)
      VALUES ('account.viewed','7','Asha','SUCCESS','account','${accountRef('1', 'A')}')`);
    const h = await all.history(me, 'A', at);
    assert.deepEqual([h.assessments.length, h.caseHistory.length, h.auditActivity.length], [2, 2, 1]);
    assert.doesNotMatch(accountRef('1', '123456789012'), /\d/);
  });

  await t.test('access control and missing records', async () => {
    await assert.rejects(own.overview(me, 'A', { datasetId: '2' }), { status: 404 });
    await assert.rejects(all.overview(me, 'NOPE', at), { status: 404 });
    await assert.rejects(all.overview(me, 'A', {}), { status: 400 });
    await assert.rejects(all.overview(me, "A' OR 1=1", at), { status: 400 });
    assert.equal((await own.list(me, {})).pagination.total, 3);
    assert.equal((await own.overview(me, 'A', at)).relatedCases.length, 1);
    assert.equal((await own.history(me, 'A', at)).caseHistory.length, 1);
  });

  await t.test('unconfigured tables are null; view is audited', async () => {
    const config = { ...base, access: 'all', findings: null, caseAccounts: null, complaintAccounts: null };
    const events = [];
    const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    await handlers({ pool, config, audit: async (e) => events.push(e) }).overview({ user: me, params: { accountId: 'A' }, query: at }, res);
    assert.equal(res.code, 200);
    assert.deepEqual([res.body.data.riskAssessment.ruleFindings, res.body.data.relatedCases, res.body.data.relatedComplaints], [null, null, null]);
    assert.deepEqual([events[0].action, events[0].resourceId], ['account.viewed', accountRef('1', 'A')]);
  });
});
