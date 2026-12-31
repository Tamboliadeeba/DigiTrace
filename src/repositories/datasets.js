// All dataset SQL. Values are always passed as parameters.

export const insertDataset = async (client, d) => (await client.query(
  `INSERT INTO datasets (name, original_filename, storage_key, uploaded_by, row_count)
   VALUES ($1, $2, $3, $4, $5) RETURNING id, dataset_id AS "datasetId"`,
  [d.name, d.fileName, d.storageKey, d.investigatorKey, d.rows])).rows[0];

// Returns rows of { id, account_ref }.
export const insertAccounts = async (client, datasetKey, accounts) => (await client.query(
  `INSERT INTO accounts (dataset_id, account_ref, first_seen_at, last_seen_at)
   SELECT $1::bigint, * FROM unnest($2::text[], $3::timestamptz[], $4::timestamptz[])
   RETURNING id, account_ref`,
  [datasetKey, accounts.map(([ref]) => ref), accounts.map(([, a]) => a.first), accounts.map(([, a]) => a.last)])).rows;

export const insertTransactions = (client, datasetKey, batch, ids) => client.query(
  `INSERT INTO transactions (dataset_id, transaction_ref, from_account_id, to_account_id, amount, occurred_at, payment_type)
   SELECT $1::bigint, * FROM unnest($2::text[], $3::bigint[], $4::bigint[], $5::numeric[], $6::timestamptz[], $7::text[])`,
  [datasetKey, batch.map((t) => t.id), batch.map((t) => ids.get(t.from)), batch.map((t) => ids.get(t.to)),
    batch.map((t) => t.amount), batch.map((t) => t.timestamp), batch.map((t) => t.type)]);

export const logUpload = (client, investigatorKey, datasetId, rows) => client.query(
  `INSERT INTO audit_logs (actor_investigator_id, action, entity_type, entity_id, details)
   VALUES ($1, 'DATASET_UPLOADED', 'dataset', $2, $3)`, [investigatorKey, datasetId, { rows }]);

export const findDataset = async (db, datasetId) => (await db.query(
  `SELECT d.dataset_id AS "datasetId", d.status, d.row_count AS rows, d.original_filename AS "fileName",
          d.uploaded_at AS "uploadedAt", i.investigator_id AS "uploadedBy", d.error_message AS "errorMessage",
          (SELECT r.summary FROM analysis_results r JOIN analysis_jobs j ON j.id = r.analysis_job_id
           WHERE j.dataset_id = d.id ORDER BY j.id DESC LIMIT 1) AS summary
   FROM datasets d JOIN investigators i ON i.id = d.uploaded_by
   WHERE d.dataset_id = $1`, [datasetId])).rows[0];
