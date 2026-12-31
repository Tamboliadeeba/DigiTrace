const test = require('node:test');
const assert = require('node:assert');
const { describe, afterFailure } = require('../src/notifications/events.cjs');
const { emitEvent } = require('../src/notifications/service.cjs');

const event = (type, extra) => ({ key: 'k1', type, message: 'm', resourceId: 'R1', ...extra });

test('priority follows the detection', () => {
  assert.equal(describe(event('HIGH_RISK_ACCOUNT')).priority, 'HIGH');
  assert.equal(describe(event('SUSPICIOUS_NETWORK', { severity: 'CRITICAL' })).priority, 'CRITICAL');
  assert.equal(describe(event('COMPLAINT_STATUS', { severity: 'CRITICAL' })).priority, 'LOW');
});
test('users never receive investigator findings', () => {
  for (const type of ['HIGH_RISK_ACCOUNT', 'SUSPICIOUS_TRANSACTION', 'SUSPICIOUS_NETWORK', 'MODEL_WARNING', 'SYSTEM_FAILURE']) {
    assert.deepEqual(describe(event(type)).roles, ['investigator']);
  }
});
test('critical and failure events ignore preferences', () => {
  assert.ok(describe(event('SYSTEM_FAILURE')).mandatory);
  assert.ok(!describe(event('CASE_UPDATED')).mandatory);
});
test('retry backs off then fails', () => {
  assert.deepEqual(afterFailure(1), { status: 'PENDING', delaySeconds: 10 });
  assert.equal(afterFailure(5).status, 'FAILED');
});
test('invalid events are rejected before any query', async () => {
  const client = { query: () => assert.fail('should not query') };
  await assert.rejects(emitEvent(client, event('NOPE')), /Invalid/);
});
