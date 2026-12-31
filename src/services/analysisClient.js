// The only code that talks to the Python service.

// Its message is safe to store and show to investigators.
export class AnalysisError extends Error {}

const invalid = () => new AnalysisError('The analysis service returned an invalid response.');
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function check(result, datasetId, transactions) {
  const expected = new Set(transactions.flatMap((t) => [t.from_account, t.to_account]));
  if (!isObject(result) || result.datasetId !== datasetId || !isObject(result.summary) || !isObject(result.activity)
      || !Array.isArray(result.accounts) || result.accounts.length !== expected.size
      || result.summary.totalTransactions !== transactions.length) throw invalid();
  for (const account of result.accounts) {
    // delete() also catches an account listed twice. Scores must be empty until Phase 09.
    if (!isObject(account) || !expected.delete(account.accountId) || !isObject(account.summary)
        || account.riskScore !== null || account.riskLevel !== null || !Array.isArray(account.reasons)) throw invalid();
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
  if (status !== 200) throw new AnalysisError('The analysis service failed.');
  let result;
  try { result = JSON.parse(text); } catch { throw invalid(); }
  return check(result, datasetId, transactions);
}
