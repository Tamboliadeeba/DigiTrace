// Runs after an analysis: investigator alerts, business rules and a notification.
// A failure here is logged and never changes the analysis result.
import generator from '../alerts/generate.cjs';
import alertRules from '../alerts/rules.cjs';
import store from '../rules/store.cjs';

async function runRules(db, config, { datasetId, result, transactions }) {
  const rules = await store.loadRules(db);
  const res = await fetch(`${config.analysisUrl}/internal/rules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Internal-Secret': config.analysisSecret },
    body: JSON.stringify({
      transactions, rules,
      accounts: result.accounts.map(({ accountId, riskScore, riskLevel }) => ({ accountId, riskScore, riskLevel })),
    }),
    redirect: 'error', signal: AbortSignal.timeout(config.analysisTimeoutMs),
  });
  if (!res.ok) throw new Error(`Rules service answered ${res.status}`);
  const { accounts } = await res.json();
  await store.saveRuleResults(db, datasetId, accounts);
  await generator.generateAlerts(db, { datasetId, accounts, transactions }, undefined, alertRules.buildTransactionAlerts);
}

export async function afterAnalysis(db, config, outcome) {
  const { datasetId, status, result } = outcome;
  try {
    await generator.generateAlerts(db, {
      datasetId, status, result, modelVersion: result?.model?.version, analyzedAt: new Date().toISOString(), error: outcome.error, jobId: outcome.jobId,
    });
    await db.query(
      `INSERT INTO notifications (investigator_id, title, message, type, severity)
       SELECT d.uploaded_by, $2, $3, 'DATASET_ANALYSIS', $4 FROM datasets d WHERE d.dataset_id = $1`,
      [datasetId, status === 'COMPLETED' ? 'Analysis completed' : 'Analysis failed',
        `Dataset ${datasetId} ${status === 'COMPLETED' ? 'has been analysed' : 'could not be analysed'}`,
        status === 'COMPLETED' ? 'INFO' : 'MEDIUM']);
    if (status === 'COMPLETED') await runRules(db, config, outcome);
  } catch (err) {
    console.error(`Follow-up for ${datasetId} failed:`, err.message);
  }
}
