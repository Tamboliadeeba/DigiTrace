// Runs after an analysis: investigator alerts, business rules and a notification.
// A failure here is logged and never changes the analysis result.
import generator from '../alerts/generate.cjs';
import alertRules from '../alerts/rules.cjs';
import store from '../rules/store.cjs';

// Runs the fraud rules and saves them. Called before the job is marked complete,
// so screens never read a model score without its rules. Returns [] if the rules fail.
export async function applyRules(db, config, { datasetId, result, transactions }) {
  try {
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
    return accounts;
  } catch (err) {
    console.error(`Fraud rules for ${datasetId} failed:`, err.message);
    return [];
  }
}

// The model result with the final (model plus rules) score and reasons, for alerts.
function withRules(result, ruleAccounts) {
  const byId = new Map(ruleAccounts.map((a) => [a.accountId, a.ruleAssessment]));
  return { ...result, accounts: result.accounts.map((a) => {
    const r = byId.get(a.accountId);
    return r?.combinedScore == null ? a : {
      ...a, riskScore: r.combinedScore, riskLevel: r.combinedLevel,
      reasons: [...r.triggered.map((t) => t.explanation), ...(a.reasons ?? [])],
    };
  }) };
}

// One bell notification per dataset and kind; occurrences counts the new alerts.
const tell = (datasetId, type, title) => (client) => client.query(
  `INSERT INTO notifications (investigator_id, title, message, type, dedupe_key)
   SELECT uploaded_by, $2::text, $3::text, $4::text, $4::text || ':' || $1::text FROM datasets WHERE dataset_id = $1::text
   ON CONFLICT (investigator_id, dedupe_key) DO UPDATE SET occurrences = notifications.occurrences + 1,
     last_occurred_at = now(), is_read = false, read_at = NULL`,
  [datasetId, title, `New alerts from dataset ${datasetId}`, type]);

export async function afterAnalysis(db, config, outcome) {
  const { datasetId, status, result, ruleAccounts = [], transactions } = outcome;
  try {
    await generator.generateAlerts(db, {
      datasetId, status, result: status === 'COMPLETED' ? withRules(result, ruleAccounts) : result, modelVersion: result?.model?.version, analyzedAt: new Date().toISOString(), error: outcome.error, jobId: outcome.jobId,
    // Analysis status belongs to Notifications, so only fraud findings become alerts.
    }, tell(datasetId, 'HIGH_RISK', 'High-risk account alerts'), (run) => alertRules.buildAlerts(run).filter((a) => a.alertType !== 'DATASET_ANALYSIS'));
    await db.query(
      `INSERT INTO notifications (investigator_id, title, message, type, severity, dedupe_key)
       SELECT d.uploaded_by, $2::text, $3::text, 'DATASET_ANALYSIS', $4, $2::text || ':' || $3::text FROM datasets d WHERE d.dataset_id = $1
       ON CONFLICT (investigator_id, dedupe_key) DO UPDATE SET occurrences = notifications.occurrences + 1,
         last_occurred_at = now(), is_read = false, read_at = NULL`,
      [datasetId, status === 'COMPLETED' ? 'Analysis completed' : 'Analysis failed',
        `Dataset ${datasetId} ${status === 'COMPLETED' ? 'has been analysed' : 'could not be analysed'}`,
        status === 'COMPLETED' ? 'INFO' : 'MEDIUM']);
    if (status === 'COMPLETED') {
      await generator.generateAlerts(db, { datasetId, accounts: ruleAccounts, transactions }, tell(datasetId, 'SUSPICIOUS', 'Suspicious transaction alerts'), alertRules.buildTransactionAlerts);
    }
  } catch (err) {
    console.error(`Follow-up for ${datasetId} failed:`, err.message);
  }
}
