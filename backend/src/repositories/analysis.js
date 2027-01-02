// All analysis job SQL. Values are always passed as parameters.

export const lockDataset = async (client, datasetId) => (await client.query(
  'SELECT id, status FROM datasets WHERE dataset_id = $1 FOR UPDATE', [datasetId])).rows[0];

export const createJob = async (client, datasetKey, investigatorKey) => {
  const { rows } = await client.query(
    'INSERT INTO analysis_jobs (dataset_id, requested_by) VALUES ($1, $2) RETURNING id', [datasetKey, investigatorKey]);
  await client.query(
    `UPDATE datasets SET status = 'PROCESSING', processing_started_at = now(), processing_completed_at = NULL, error_message = NULL
     WHERE id = $1`, [datasetKey]);
  return rows[0].id;
};

export const logStart = (client, investigatorKey, datasetId) => client.query(
  `INSERT INTO audit_logs (actor_investigator_id, action, entity_type, entity_id)
   VALUES ($1, 'ANALYSIS_STARTED', 'dataset', $2)`, [investigatorKey, datasetId]);

// Times are sent in UTC with microseconds, as they are stored.
export const loadTransactions = async (db, datasetKey) => (await db.query(
  `SELECT t.transaction_ref AS transaction_id, f.account_ref AS from_account, r.account_ref AS to_account,
          t.amount::float8 AS amount,
          to_char(t.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS timestamp
   FROM transactions t
   JOIN accounts f ON f.id = t.from_account_id
   JOIN accounts r ON r.id = t.to_account_id
   WHERE t.dataset_id = $1
   ORDER BY t.occurred_at, t.id`, [datasetKey])).rows;

// Returns false if the job is no longer running.
export async function finishJob(client, jobId, datasetKey, status, error = null) {
  const { rowCount } = await client.query(
    `UPDATE analysis_jobs SET status = $2, completed_at = now(), error_message = $3
     WHERE id = $1 AND status = 'PROCESSING'`, [jobId, status, error]);
  if (!rowCount) return false;
  await client.query(
    'UPDATE datasets SET status = $2, processing_completed_at = now(), error_message = $3 WHERE id = $1',
    [datasetKey, status, error]);
  return true;
}

export const saveResult = (client, jobId, { summary, activity, accounts }) => client.query(
  'INSERT INTO analysis_results (analysis_job_id, summary, activity, accounts) VALUES ($1, $2, $3, $4)',
  // Arrays must be turned into JSON text, or the driver sends a PostgreSQL array.
  [jobId, JSON.stringify(summary), JSON.stringify(activity), JSON.stringify(accounts)]);

export const runningJobs = async (db) => (await db.query(
  `SELECT j.id, j.dataset_id AS "datasetKey", d.dataset_id AS "datasetId"
   FROM analysis_jobs j JOIN datasets d ON d.id = j.dataset_id WHERE j.status = 'PROCESSING'`)).rows;
