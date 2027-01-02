// The only code that talks to the Python service.

// Its message is safe to store and show to investigators.
export class AnalysisError extends Error {}

const invalid = () => new AnalysisError('The analysis service returned an invalid response.');
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const isRatio = (value) => value === null || (typeof value === 'number' && value >= 0 && value <= 1);
const levelOf = (score) => (score >= 70 ? 'HIGH' : score >= 40 ? 'MEDIUM' : 'LOW');

function checkModel(model) {
  if (!isObject(model)) return false;
  if (model.status === 'UNAVAILABLE') return true;
  const { metrics } = model;
  return model.status === 'SCORED' && typeof model.version === 'string' && /^[A-Za-z0-9._-]{1,50}$/.test(model.version)
    && !Number.isNaN(Date.parse(model.trainedAt))
    && (metrics === null || (isObject(metrics) && isRatio(metrics.precision) && isRatio(metrics.recall)
      && !Number.isNaN(Date.parse(metrics.evaluatedAt))));
}

// A score is either absent, or a whole number with the matching level from an available model.
function checkScore({ riskScore, riskLevel }, scored) {
  if (riskScore === null) return riskLevel === null;
  return scored && Number.isInteger(riskScore) && riskScore >= 0 && riskScore <= 100 && riskLevel === levelOf(riskScore);
}

function check(result, datasetId, transactions) {
  const expected = new Set(transactions.flatMap((t) => [t.from_account, t.to_account]));
  if (!isObject(result) || result.datasetId !== datasetId || !isObject(result.summary) || !isObject(result.activity)
      || !Array.isArray(result.accounts) || result.accounts.length !== expected.size
      || result.summary.totalTransactions !== transactions.length || !checkModel(result.model)) throw invalid();
  for (const account of result.accounts) {
    // delete() also catches an account listed twice.
    if (!isObject(account) || !expected.delete(account.accountId) || !isObject(account.summary)
        || !checkScore(account, result.model.status === 'SCORED')
        || !Array.isArray(account.reasons) || !account.reasons.every((r) => typeof r === 'string' && r.trim())
        || !Array.isArray(account.ruleFindings)
        || !account.ruleFindings.every((f) => isObject(f) && typeof f.code === 'string' && typeof f.reason === 'string' && f.reason.trim())) {
      throw invalid();
    }
  }
  return result;
}

export async function requestAnalysis({ analysisUrl, analysisSecret, analysisTimeoutMs }, datasetId, transactions) {
  let status, text;
  try {
    const res = await fetch(`${analysisUrl}/internal/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Secret': analysisSecret },
      body: JSON.stringify({ datasetId, transactions }),
      redirect: 'error', // the secret is never sent anywhere else
      signal: AbortSignal.timeout(analysisTimeoutMs),
    });
    status = res.status;
    text = await res.text();
  } catch (err) {
    throw new AnalysisError(err.name === 'TimeoutError'
      ? 'The analysis service timed out.' : 'The analysis service could not be reached.', { cause: err });
  }
  if (status === 401) throw new AnalysisError('The analysis service rejected the internal secret.');
  if (status === 400) throw new AnalysisError('The analysis service rejected the transaction data.');
  if (status === 413) throw new AnalysisError('The dataset is too large for the analysis service.');
  if (status !== 200) {
    // Logged for the operator only; the investigator sees the short message.
    console.error(`Analysis service answered HTTP ${status} at ${analysisUrl}: ${text.slice(0, 300)}`);
    throw new AnalysisError('The analysis service failed.');
  }
  let result;
  try { result = JSON.parse(text); } catch { throw invalid(); }
  return check(result, datasetId, transactions);
}
