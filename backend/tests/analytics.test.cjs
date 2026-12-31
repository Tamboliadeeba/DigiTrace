// Needs psql and an EMPTY scratch database: TEST_DATABASE_URL=postgresql://... node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createPool } = require('./psqlClient.cjs');
const { getDashboardAnalytics } = require('../analytics/service.cjs');
const { analyticsHandler } = require('../analytics/route.cjs');
const base = require('../analytics/config.cjs');

const url = process.env.TEST_DATABASE_URL;
const all = { ...base, access: 'all' };
const sql = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/--.*$/gm, '').split(';').filter((s) => s.trim());
const call = async (handler, query = {}) => {
  const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ query, user: { id: 7 } }, res);
  return res;
};

test('dashboard analytics', { skip: !url && 'set TEST_DATABASE_URL' }, async (t) => {
  const pool = createPool(url);
  t.after(() => pool.end());
  // Refuses to run on a database that already has these tables; nothing is dropped.
  for (const s of sql('schema.sql')) await pool.query(s);

  await t.test('empty tables', async () => {
    const r = await getDashboardAnalytics(pool, all);
    assert.equal(r.overview.totalComplaints, 0);
    assert.equal(r.riskDistribution.averageRiskScore, null);
    assert.equal(r.riskDistribution.percentages.high, null);
    assert.equal(r.transactionSummary.averageAmount, null);
    assert.deepEqual(r.activity.transactionTrend, []);
    assert.deepEqual(r.unavailable, []);
  });

  for (const s of sql('seed.sql')) await pool.query(s);

  await t.test('status counts', async () => {
    const r = await getDashboardAnalytics(pool, all);
    const o = r.overview;
    assert.deepEqual([o.totalComplaints, o.pendingComplaints, o.underReviewComplaints, o.resolvedComplaints, o.rejectedComplaints], [5, 2, 1, 1, 1]);
    assert.deepEqual([o.totalCases, o.openCases, o.closedCases], [3, 2, 1]);
    const d = r.datasetSummary;
    assert.deepEqual([d.totalDatasets, d.analysedDatasets, d.pendingDatasets, d.failedDatasets, d.totalRowsProcessed], [4, 2, 1, 1, 5]);
    assert.deepEqual(r.complaintCaseSummary, { complaintsWithCase: 1, casesWithoutComplaint: 1 });
  });

  await t.test('risk: latest per account, failed datasets excluded', async () => {
    const r = (await getDashboardAnalytics(pool, all)).riskDistribution;
    assert.deepEqual([r.high, r.medium, r.low, r.totalAccounts, r.averageRiskScore], [1, 1, 1, 3, 46.67]);
    assert.equal(r.percentages.high, 33.33);
  });

  await t.test('transactions: cross-dataset duplicates and timezone', async () => {
    const r = await getDashboardAnalytics(pool, all);
    const s = r.transactionSummary;
    // T1 merged; the two rows without a reference are both kept.
    assert.deepEqual([s.totalTransactions, s.totalAmount, s.averageAmount, s.uniqueAccounts], [4, 400, 100, 4]);
    assert.deepEqual(r.activity.transactionTrend, [{ date: '2026-12-01', count: 4, amount: 400 }]);
    assert.equal(r.activity.caseCreationTrend[0].date, '2026-12-02');
  });

  await t.test('limits and own-records access', async () => {
    const one = await getDashboardAnalytics(pool, all, { limit: 1 });
    assert.equal(one.activity.recentActivities.length, 1);
    assert.equal(one.activity.recentActivities[0].action, 'CLOSED');
    const mine = await getDashboardAnalytics(pool, { ...base, access: 'own' }, { userId: 8 });
    assert.equal(mine.overview.totalCases, 1);
    assert.equal(mine.overview.totalDatasets, 1);
    assert.equal(mine.transactionSummary.totalTransactions, 2);
    assert.equal(mine.activity.recentActivities.length, 1);
  });

  await t.test('missing analysis table is null, not zero', async () => {
    const cfg = { ...all, tables: { ...base.tables, risk: { ...base.tables.risk, name: 'no_such_table' } } };
    const r = await getDashboardAnalytics(pool, cfg);
    assert.equal(r.riskDistribution, null);
    assert.deepEqual(r.unavailable, ['risk']);
    assert.equal(r.transactionSummary.totalTransactions, 4);
  });

  await t.test('handler: 200, 400, 500', async () => {
    const handler = analyticsHandler({ pool, config: all });
    assert.equal((await call(handler)).code, 200);
    assert.equal((await call(handler, { days: '0' })).code, 400);
    assert.equal((await call(handler, { limit: '1;drop' })).code, 400);
    const broken = { connect: async () => { throw new Error('secret host refused'); } };
    const res = await call(analyticsHandler({ pool: broken, config: all, logger: { error() {} } }));
    assert.equal(res.code, 500);
    assert.doesNotMatch(JSON.stringify(res.body), /secret/);
  });

  await t.test('access mode must be chosen', () => assert.rejects(getDashboardAnalytics(pool, base), /set access/));
});
