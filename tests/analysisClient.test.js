// Node to Python communication, against a small stand-in server. No database needed.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { AnalysisError, requestAnalysis } from '../src/services/analysisClient.js';

const transactions = [{ transaction_id: 'T1', from_account: 'A', to_account: 'B', amount: 5, timestamp: '2026-01-01T00:00:00Z' }];
const account = (accountId) => ({ accountId, riskScore: null, riskLevel: null, reasons: [], ruleFindings: [], summary: {} });
const good = { datasetId: 'DS001', summary: { totalTransactions: 1 }, activity: {}, model: { status: 'UNAVAILABLE' }, accounts: [account('A'), account('B')] };

describe('analysis service client', () => {
  let server, config, reply, seen;
  const call = (changes) => requestAnalysis({ ...config, ...changes }, 'DS001', transactions);
  const fails = (promise, pattern) => assert.rejects(promise, (err) => err instanceof AnalysisError && pattern.test(err.message));

  before(async () => {
    server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        seen = { url: req.url, secret: req.headers['x-internal-secret'], body: JSON.parse(body) };
        if (!reply) return; // never answers
        res.writeHead(reply.status, reply.headers).end(reply.body);
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    config = { analysisUrl: `http://127.0.0.1:${server.address().port}`, analysisSecret: 's'.repeat(32), analysisTimeoutMs: 2000 };
  });
  after(() => { server.closeAllConnections(); server.close(); });

  test('sends the secret and data, and returns the result', async () => {
    reply = { status: 200, body: JSON.stringify(good) };
    assert.deepEqual(await call(), good);
    assert.deepEqual(seen, { url: '/internal/analyze', secret: config.analysisSecret, body: { datasetId: 'DS001', transactions } });
  });

  test('rejects invalid responses', async () => {
    const bad = [
      'not json', 'null', { ...good, datasetId: 'DS002' }, { ...good, accounts: [account('A')] },
      { ...good, accounts: [account('A'), account('A')] }, { ...good, accounts: [account('A'), account('Z')] },
      { ...good, summary: { totalTransactions: 2 } },
      { ...good, accounts: [{ ...account('A'), riskScore: 87 }, account('B')] },
    ];
    for (const body of bad) {
      reply = { status: 200, body: typeof body === 'string' ? body : JSON.stringify(body) };
      await fails(call(), /invalid response/);
    }
  });

  test('accepts scores only from an available model, with the matching level', async () => {
    const model = { status: 'SCORED', version: 'v1', algorithm: 'IsolationForest', trainingData: 'synthetic',
      trainedAt: '2026-01-01T00:00:00Z', metrics: null };
    const scored = (riskScore, riskLevel) => ({ ...good, model, accounts: [{ ...account('A'), riskScore, riskLevel }, account('B')] });
    reply = { status: 200, body: JSON.stringify(scored(70, 'HIGH')) };
    assert.equal((await call()).accounts[0].riskScore, 70);
    for (const bad of [scored(101, 'HIGH'), scored(70, 'MEDIUM'), scored(12.5, 'LOW'), scored(null, 'LOW')]) {
      reply = { status: 200, body: JSON.stringify(bad) };
      await fails(call(), /invalid response/);
    }
  });

  test('maps error statuses and redirects', async () => {
    for (const [status, pattern] of [[401, /secret/], [400, /rejected/], [413, /too large/], [500, /failed/]]) {
      reply = { status, body: '{}' };
      await fails(call(), pattern);
    }
    reply = { status: 307, headers: { Location: 'http://127.0.0.1:1/' }, body: '' };
    await fails(call(), /could not be reached/);
  });

  test('handles timeouts and an unavailable service', async () => {
    reply = null;
    await fails(call({ analysisTimeoutMs: 200 }), /timed out/);
    await fails(call({ analysisUrl: 'http://127.0.0.1:1' }), /could not be reached/);
  });
});
