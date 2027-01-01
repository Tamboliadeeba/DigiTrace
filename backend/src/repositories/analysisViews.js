// Read queries for the account list, account details and network graph.
import { AppError } from '../utils/AppError.js';

const LEVELS = ['HIGH', 'MEDIUM', 'LOW'];

// "latest" means the newest uploaded dataset.
export async function findDatasetRow(db, datasetId) {
  const latest = datasetId === 'latest';
  const row = (latest || /^DS\d{3,19}$/.test(datasetId)) && (await db.query(
    `SELECT id, dataset_id AS "datasetId", status FROM datasets
     WHERE ${latest ? 'true' : 'dataset_id = $1'} ORDER BY id DESC LIMIT 1`, latest ? [] : [datasetId])).rows[0];
  if (!row) throw new AppError(404, 'NOT_FOUND', latest ? 'No dataset yet. Upload a CSV file to begin.' : 'Dataset not found.');
  return row;
}

export async function listAccounts(db, datasetKey, risk) {
  if (risk && !LEVELS.includes(risk)) throw new AppError(400, 'VALIDATION_ERROR', 'risk must be HIGH, MEDIUM or LOW.');
  return (await db.query(
    `SELECT a.account_ref AS "accountId", r.risk_score AS "riskScore", r.risk_level AS "riskLevel"
     FROM latest_account_risk r JOIN accounts a ON a.id = r.account_id
     WHERE r.dataset_id = $1 AND ($2::text IS NULL OR r.risk_level = $2)
     ORDER BY r.risk_score DESC, a.account_ref`, [datasetKey, risk || null])).rows;
}

export async function accountDetails(db, datasetKey, accountId) {
  const account = (await db.query(
    `SELECT a.account_ref AS "accountId", r.risk_score AS "riskScore", r.risk_level AS "riskLevel",
            COALESCE(r.total_in, (SELECT sum(amount) FROM transactions WHERE to_account_id = a.id), 0)::float8 AS "totalIn",
            COALESCE(r.total_out, (SELECT sum(amount) FROM transactions WHERE from_account_id = a.id), 0)::float8 AS "totalOut",
            COALESCE((SELECT json_agg(x.explanation ORDER BY x.grp, x.rank, x.key) FROM (
                 SELECT 0 AS grp, CASE t.severity WHEN 'CRITICAL' THEN 0 WHEN 'HIGH' THEN 1 ELSE 2 END AS rank, t.rule_id AS key, t.explanation
                 FROM rule_evaluation_results v JOIN triggered_rules t ON t.evaluation_id = v.id
                 JOIN datasets d ON d.dataset_id = v.dataset_id WHERE d.id = a.dataset_id AND v.account_id = a.account_ref
                 UNION ALL
                 SELECT 1, e.id, '', e.explanation FROM risk_explanations e WHERE e.risk_result_id = r.id) x), '[]') AS reasons
     FROM accounts a LEFT JOIN latest_account_risk r ON r.account_id = a.id
     WHERE a.dataset_id = $1 AND a.account_ref = $2`, [datasetKey, accountId])).rows[0];
  if (!account) throw new AppError(404, 'NOT_FOUND', 'Account not found.');
  return account;
}

export async function listTransactions(db, datasetKey) {
  return (await db.query(
    `SELECT t.transaction_ref AS id, f.account_ref AS source, r.account_ref AS target, t.amount::float8 AS amount,
            to_char(t.occurred_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD"T"HH24:MI:SS"+05:30"') AS timestamp,
            t.payment_type AS type
     FROM transactions t
     JOIN accounts f ON f.id = t.from_account_id
     JOIN accounts r ON r.id = t.to_account_id
     WHERE t.dataset_id = $1 ORDER BY t.occurred_at, t.id`, [datasetKey])).rows;
}

export async function graph(db, datasetKey) {
  const nodes = (await db.query(
    `SELECT a.account_ref AS id, r.risk_level AS "riskLevel"
     FROM accounts a LEFT JOIN latest_account_risk r ON r.account_id = a.id
     WHERE a.dataset_id = $1 ORDER BY a.id`, [datasetKey])).rows;
  return { nodes, edges: await listTransactions(db, datasetKey) };
}
