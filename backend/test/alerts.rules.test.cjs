const test = require('node:test');
const assert = require('node:assert');
const { buildAlerts, canTransition } = require('../src/alerts/rules.cjs');

const run = (accounts, extra) => buildAlerts({ datasetId: 'DS001', status: 'COMPLETED', result: { accounts }, ...extra });
const acc = (riskScore, riskLevel = 'HIGH') => ({ accountId: 'ACC_A', riskScore, riskLevel, reasons: ['r'] });
const risk = (list) => list.filter((a) => a.alertType === 'HIGH_RISK_ACCOUNT');

test('severity mapping', () => {
  assert.equal(risk(run([acc(87)]))[0].severity, 'HIGH');
  assert.equal(risk(run([acc(90)]))[0].severity, 'CRITICAL');
  assert.equal(risk(run([acc(50, 'MEDIUM')])).length, 0);
});
test('incomplete assessment raises only an operational alert', () => {
  const out = run([{ accountId: 'ACC_A', riskLevel: 'HIGH' }]);
  assert.equal(risk(out).length, 0);
  assert.ok(out.some((a) => a.title.startsWith('Incomplete')));
});
test('same finding, same fingerprint; new model version, new one', () => {
  assert.equal(risk(run([acc(87)]))[0].fingerprint, risk(run([acc(87)]))[0].fingerprint);
  assert.notEqual(risk(run([acc(87)]))[0].fingerprint, risk(run([acc(87)], { modelVersion: 'v2' }))[0].fingerprint);
});
test('failed and unfinished runs', () => {
  assert.equal(buildAlerts({ datasetId: 'D', status: 'FAILED' }).length, 1);
  assert.equal(buildAlerts({ datasetId: 'D', status: 'PROCESSING' }).length, 0);
});
test('status transitions', () => {
  assert.ok(canTransition('NEW', 'ACKNOWLEDGED'));
  assert.ok(!canTransition('RESOLVED', 'NEW'));
});
