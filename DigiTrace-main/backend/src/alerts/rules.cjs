const crypto = require('crypto');
const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'];
const TRANSITIONS = {
  NEW: ['ACKNOWLEDGED', 'UNDER_INVESTIGATION', 'RESOLVED', 'DISMISSED'],
  ACKNOWLEDGED: ['UNDER_INVESTIGATION', 'RESOLVED', 'DISMISSED'],
  UNDER_INVESTIGATION: ['RESOLVED', 'DISMISSED'],
  RESOLVED: [],
  DISMISSED: [],
};
const canTransition = (from, to) => (TRANSITIONS[from] || []).includes(to);
const hash = (parts) => crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');

function alert(datasetId, type, severity, title, description, extra, key) {
  return {
    alertType: type, severity, title, description, datasetId,
    accountId: null, transactionId: null, riskScore: null, riskLevel: null,
    ...extra, fingerprint: hash([datasetId, type, ...key]),
  };
}

// run = { datasetId, status: 'COMPLETED' | 'FAILED', result, modelVersion, analyzedAt }
function buildAlerts({ datasetId, status, result, modelVersion = 'v1', analyzedAt, error, jobId = null }) {
  const source = { modelVersion, analyzedAt: analyzedAt || null };
  const op = (severity, title, description, key) =>
    alert(datasetId, 'DATASET_ANALYSIS', severity, title, description, { sourceReference: source }, key);

  if (status === 'FAILED') {
    return [op('MEDIUM', `Analysis failed: ${datasetId}`, error || 'The dataset analysis did not complete.', ['FAILED', modelVersion, jobId])];
  }
  if (status !== 'COMPLETED') return [];
  if (!Array.isArray(result?.accounts)) {
    return [op('MEDIUM', `Invalid analysis result: ${datasetId}`, 'The result has no account list.', ['INVALID', modelVersion])];
  }

  const alerts = [op('LOW', `Analysis completed: ${datasetId}`, `${result.accounts.length} accounts assessed.`, ['COMPLETED', modelVersion])];
  let skipped = 0;

  for (const a of result.accounts) {
    const complete = a.accountId && Number.isFinite(a.riskScore) && a.riskScore >= 0 && a.riskScore <= 100 && a.riskLevel;
    if (!complete) { skipped++; continue; }
    if (a.riskLevel !== 'HIGH') continue;
    alerts.push(alert(datasetId, 'HIGH_RISK_ACCOUNT', a.riskScore >= 90 ? 'CRITICAL' : 'HIGH',
      `High-risk account ${a.accountId}`,
      (a.reasons || []).join('; ') || 'No explanation was returned by the model.',
      { accountId: a.accountId, riskScore: a.riskScore, riskLevel: a.riskLevel, sourceReference: source },
      [a.accountId, a.riskScore, modelVersion]));
  }

  // Used only if the Python service sends findings (see docs/PHASE14.md)
  for (const f of result.findings || []) {
    const type = { TRANSACTION: 'SUSPICIOUS_TRANSACTION', NETWORK: 'SUSPICIOUS_NETWORK' }[f.category];
    if (!type || !f.ref || !f.explanation || !SEVERITIES.includes(f.severity)) { skipped++; continue; }
    alerts.push(alert(datasetId, type, f.severity, f.title || `${f.category} finding`, f.explanation,
      {
        accountId: f.accountId || null, transactionId: f.transactionId || null,
        sourceReference: { ...source, ref: f.ref, metrics: f.metrics || {}, relatedAccounts: f.relatedAccounts || [] },
      },
      [f.ref, modelVersion]));
  }

  if (skipped) {
    alerts.push(op('MEDIUM', `Incomplete results: ${datasetId}`, `${skipped} entries were incomplete and raised no risk alert.`, ['INCOMPLETE', modelVersion, skipped]));
  }
  return alerts;
}

// One alert per transaction flagged by the unusual-amount rule (the only rule that judges single transactions).
function buildTransactionAlerts({ datasetId, accounts = [], transactions = [] }) {
  const byId = new Map(transactions.map((t) => [t.transaction_id, t]));
  return accounts.flatMap((a) => (a.ruleAssessment?.triggered || [])
    .filter((r) => r.ruleId === 'BR001')
    .flatMap((r) => (r.transactionIds || []).filter((id) => byId.has(id)).map((id) => {
      const { amount } = byId.get(id);
      return alert(datasetId, 'SUSPICIOUS_TRANSACTION', r.severity, `Suspicious transaction ${id}`,
        `Transaction of INR ${amount}. ${r.explanation}`,
        { accountId: a.accountId, transactionId: id, sourceReference: { ruleId: r.ruleId, amount } },
        [id, a.accountId, r.ruleId]);
    })));
}

module.exports = { SEVERITIES, TRANSITIONS, canTransition, buildAlerts, buildTransactionAlerts };
