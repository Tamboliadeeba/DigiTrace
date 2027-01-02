// Risk results, explanations and model records. Values are always passed as parameters.
const BATCH = 5000;

// A training run is identified by its version name and training time. The same run is registered once and reused.
// A different run with a taken name (models retrained on another copy of the project) is registered as
// name.2, name.3 and so on, so earlier records are never changed.
async function registerRun(client, { version, algorithm, trainingData, trainedAt }) {
  for (let revision = 1; revision <= 1000; revision += 1) {
    const suffix = revision === 1 ? '' : `.${revision}`;
    const name = version.slice(0, 50 - suffix.length) + suffix;
    await client.query(
      'INSERT INTO model_versions (version, description, trained_at) VALUES ($1, $2, $3) ON CONFLICT (version) DO NOTHING',
      [name, `${algorithm} trained on ${trainingData} data`, trainedAt]);
    const saved = (await client.query('SELECT id, trained_at FROM model_versions WHERE version = $1', [name])).rows[0];
    if (new Date(saved.trained_at).getTime() === Date.parse(trainedAt)) return { id: saved.id, version: name };
  }
  throw new Error(`Too many training runs are registered as ${version}`);
}

// Returns { id, version }, where version is the name the run is registered under.
export async function saveModelVersion(client, model) {
  const { trainedAt, metrics } = model;
  const saved = await registerRun(client, model);
  if (metrics) {
    await client.query(
      `INSERT INTO model_metrics (model_version_id, "precision", recall, evaluated_at, extra_metrics)
       SELECT $1::bigint, $2::numeric, $3::numeric, $4::timestamptz, $5::jsonb
       WHERE NOT EXISTS (SELECT 1 FROM model_metrics WHERE model_version_id = $1::bigint AND evaluated_at = $4::timestamptz)`,
      [saved.id, metrics.precision, metrics.recall, metrics.evaluatedAt, JSON.stringify(metrics)]);
  }
  return saved;
}

export const setJobModel = (client, jobId, modelKey) => client.query(
  'UPDATE analysis_jobs SET model_version_id = $2 WHERE id = $1', [jobId, modelKey]);

// Only scored accounts are stored here. Model reasons have no rule_code; rule findings do.
export async function saveRiskResults(client, jobId, datasetKey, accounts) {
  const scored = accounts.filter((a) => a.riskScore !== null);
  for (let i = 0; i < scored.length; i += BATCH) {
    const part = scored.slice(i, i + BATCH);
    const column = (name) => part.map((a) => a.summary[name]);
    const { rows } = await client.query(
      `WITH saved AS (
         INSERT INTO account_risk_results (analysis_job_id, dataset_id, account_id, risk_score, total_in, total_out, incoming_count, outgoing_count)
         SELECT $1::bigint, $2::bigint, a.id, x.score, x.total_in, x.total_out, x.incoming, x.outgoing
         FROM unnest($3::text[], $4::smallint[], $5::numeric[], $6::numeric[], $7::int[], $8::int[])
           AS x(ref, score, total_in, total_out, incoming, outgoing)
         JOIN accounts a ON a.dataset_id = $2::bigint AND a.account_ref = x.ref
         RETURNING id, account_id
       )
       SELECT saved.id, a.account_ref FROM saved JOIN accounts a ON a.id = saved.account_id`,
      [jobId, datasetKey, part.map((a) => a.accountId), part.map((a) => a.riskScore),
        column('totalIn'), column('totalOut'), column('incomingCount'), column('outgoingCount')]);
    if (rows.length !== part.length) throw new Error('Some results do not match the dataset accounts');

    const ids = new Map(rows.map((r) => [r.account_ref, r.id]));
    const explanations = part.flatMap((a) => [
      ...a.reasons.map((text) => [ids.get(a.accountId), text, null]),
      ...a.ruleFindings.map((f) => [ids.get(a.accountId), f.reason, f.code]),
    ]);
    if (explanations.length) {
      await client.query(
        'INSERT INTO risk_explanations (risk_result_id, explanation, rule_code) SELECT * FROM unnest($1::bigint[], $2::text[], $3::text[])',
        [0, 1, 2].map((n) => explanations.map((row) => row[n])));
    }
  }
}

// Medium and high accounts of the latest completed run. Null if that run had no scores.
export const countFlagged = async (db, datasetId) => (await db.query(
  `SELECT CASE WHEN count(r.id) > 0 THEN (count(r.id) FILTER (WHERE r.risk_score >= 40))::int END AS flagged
   FROM datasets d LEFT JOIN latest_account_risk r ON r.dataset_id = d.id
   WHERE d.dataset_id = $1`, [datasetId])).rows[0].flagged;

export const latestModel = async (db) => (await db.query(
  `SELECT v.version, m."precision"::float8 AS "precision", m.recall::float8 AS recall,
          v.trained_at AS "lastTrainedAt", m.extra_metrics->>'evaluationData' AS "evaluationData"
   FROM model_versions v
   LEFT JOIN LATERAL (SELECT * FROM model_metrics WHERE model_version_id = v.id ORDER BY evaluated_at DESC LIMIT 1) m ON true
   WHERE v.trained_at IS NOT NULL
   ORDER BY v.trained_at DESC, v.id DESC LIMIT 1`)).rows[0];
