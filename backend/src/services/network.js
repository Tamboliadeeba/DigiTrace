// NetworkX analysis of one dataset's stored transactions, done by the Python service.
export async function analyseNetwork({ analysisUrl, analysisSecret, analysisTimeoutMs }, datasetId, edges, accounts) {
  const failed = (reason) => ({ warning: `Network analysis is unavailable: ${reason} The graph below still shows the stored transactions.` });
  if (!analysisUrl) return failed('the analysis service is not set up on the API server.');
  if (!edges.length) return {};
  try {
    const res = await fetch(`${analysisUrl}/internal/graph`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Secret': analysisSecret },
      body: JSON.stringify({
        datasetId,
        transactions: edges.map((e) => ({ transaction_id: e.id, from_account: e.source, to_account: e.target, amount: e.amount, timestamp: e.timestamp })),
        accounts,
        filters: { limit: edges.length },
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(analysisTimeoutMs),
    });
    const body = await res.json().catch(() => null);
    if (res.status === 401) return failed('the two services have different INTERNAL_SERVICE_SECRET values.');
    if (!res.ok || !body?.summary || !Array.isArray(body.indicators)) {
      return failed(`the analysis service answered HTTP ${res.status}${body?.error ? ` (${body.error})` : ''}.`);
    }
    return { summary: body.summary, indicators: body.indicators };
  } catch (err) {
    console.error(`Network analysis of ${datasetId} failed:`, err);
    return failed(err.name === 'TimeoutError' ? 'the analysis service timed out.' : 'the analysis service could not be reached.');
  }
}
