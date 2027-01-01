// Investigation cases and their PDF report.
import { findDatasetRow } from '../repositories/analysisViews.js';
import { findInvestigatorKey } from '../repositories/investigator.js';
import { AppError } from '../utils/AppError.js';
import { buildReport } from './report.js';

const notFound = () => new AppError(404, 'NOT_FOUND', 'Case not found.');

const SELECT = `
  SELECT k.id, k.case_id AS "caseId", k.status, k.suspect_source AS "suspectSource", c.complaint_id AS "complaintId", d.dataset_id AS "datasetId",
         a.account_ref AS "accountReference", k.fraud_category AS "fraudCategory", r.risk_score AS "riskScore",
         r.risk_level AS "riskLevel", i.investigator_id AS "assignedInvestigator",
         (SELECT count(*)::int FROM transactions t WHERE t.dataset_id = k.dataset_id) AS "transactionCount",
         k.created_at AS "createdAt", k.updated_at AS "updatedAt"
  FROM cases k
  JOIN complaints c ON c.id = k.complaint_id
  JOIN investigators i ON i.id = k.assigned_investigator_id
  LEFT JOIN datasets d ON d.id = k.dataset_id
  LEFT JOIN accounts a ON a.id = k.account_id
  LEFT JOIN latest_account_risk r ON r.account_id = k.account_id`;

const history = async (db, key) => (await db.query(
  `SELECT h.action, i.investigator_id AS by, h.created_at AS at, h.remark
   FROM case_history h JOIN investigators i ON i.id = h.investigator_id
   WHERE h.case_id = $1 ORDER BY h.id`, [key])).rows;

// Dashboard counts cover every case, whatever the page is filtering on.
const STATS = `
  SELECT count(*)::int AS total,
         count(*) FILTER (WHERE k.status = 'OPEN')::int AS active,
         count(*) FILTER (WHERE k.status = 'OPEN' AND r.risk_level = 'HIGH')::int AS "highRiskOpen",
         count(*) FILTER (WHERE k.status = 'CLOSED')::int AS resolved
  FROM cases k
  LEFT JOIN latest_account_risk r ON r.account_id = k.account_id`;

export async function listCases(db) {
  const [cases, stats] = await Promise.all([db.query(`${SELECT} ORDER BY k.id DESC`), db.query(STATS)]);
  return { cases: cases.rows.map(({ id, ...item }) => item), stats: stats.rows[0] };
}

async function findCase(db, caseId) {
  const row = /^CASE\d{3,19}$/.test(caseId) && (await db.query(`${SELECT} WHERE k.case_id = $1`, [caseId])).rows[0];
  if (!row) throw notFound();
  return row;
}

export async function caseDetails(db, caseId) {
  const { id, ...item } = await findCase(db, caseId);
  const complaint = (await db.query(
    `SELECT title, description, category, amount::float8 AS amount, to_char(incident_date, 'YYYY-MM-DD') AS "incidentDate",
            transaction_id AS "transactionId", status, to_char(transaction_date, 'YYYY-MM-DD') AS "transactionDate",
            payment_method AS "paymentMethod", bank_name AS "bankName", recipient, recipient_name AS "recipientName",
            recipient_upi_id AS "recipientUPIId", recipient_account_details AS "recipientAccountDetails"
     FROM complaints WHERE complaint_id = $1`, [item.complaintId])).rows[0] ?? null;
  return { ...item, complaint, history: await history(db, id) };
}

async function inTransaction(db, investigatorId, work) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const investigatorKey = await findInvestigatorKey(client, investigatorId);
    if (!investigatorKey) throw new AppError(401, 'INVALID_TOKEN', 'Please log in again.');
    const result = await work(client, investigatorKey);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

const record = async (client, caseKey, investigatorKey, caseId, action, remark = null) => {
  await client.query('INSERT INTO case_history (case_id, action, investigator_id, remark) VALUES ($1, $2, $3, $4)',
    [caseKey, action, investigatorKey, remark]);
  await client.query(
    `INSERT INTO audit_logs (actor_investigator_id, action, entity_type, entity_id) VALUES ($1, $2, 'case', $3)`,
    [investigatorKey, action, caseId]);
};

const readRemark = (value) => {
  if (value != null && typeof value !== 'string') throw new AppError(400, 'VALIDATION_ERROR', 'Remark must be text.');
  const remark = (value ?? '').trim().replaceAll('\u0000', '');
  if (remark.length > 2000) throw new AppError(400, 'VALIDATION_ERROR', 'Remark can be up to 2000 characters.');
  return remark || null;
};

// The suspect is the account that received the complaint's transaction, not the
// highest score in the whole file. The investigator may name an account instead.
async function findSuspect(client, datasetKey, transactionRef, chosen) {
  if (chosen) {
    const account = (await client.query(
      'SELECT id FROM accounts WHERE dataset_id = $1 AND account_ref = $2', [datasetKey, chosen])).rows[0];
    if (!account) throw new AppError(400, 'VALIDATION_ERROR', `Account ${chosen.slice(0, 100)} is not in this dataset.`);
    return { id: account.id, source: 'MANUAL', note: `Suspect ${chosen} was selected manually.` };
  }
  const ref = (transactionRef ?? '').trim();
  const paid = ref && (await client.query(
    `SELECT to_account_id AS id FROM transactions WHERE dataset_id = $1 AND lower(transaction_ref) = lower($2)
     ORDER BY (transaction_ref = $2) DESC, id LIMIT 1`, [datasetKey, ref])).rows[0];
  if (!paid) {
    // 422 tells the form to offer the list of accounts.
    throw new AppError(422, 'TRANSACTION_NOT_FOUND',
      "The complaint's transaction ID is not in this dataset. Select the suspect account.");
  }
  return { id: paid.id, source: 'COMPLAINT_TRANSACTION', note: null };
}

export async function createCase(db, investigatorId, body = {}) {
  const complaintId = String(body.complaintId ?? '').trim();
  const datasetId = String(body.datasetId ?? '').trim();
  const chosen = String(body.accountReference ?? '').trim().replaceAll('\u0000', '');
  if (!complaintId || !datasetId) throw new AppError(400, 'VALIDATION_ERROR', 'complaintId and datasetId are required.');
  const dataset = await findDatasetRow(db, datasetId);
  return inTransaction(db, investigatorId, async (client, investigatorKey) => {
    const complaint = (await client.query(
      'SELECT id, category, title, transaction_id FROM complaints WHERE complaint_id = $1 FOR UPDATE', [complaintId])).rows[0];
    if (!complaint) throw new AppError(404, 'NOT_FOUND', 'Complaint not found.');
    const suspect = await findSuspect(client, dataset.id, complaint.transaction_id, chosen);
    let made;
    try {
      made = (await client.query(
        `INSERT INTO cases (complaint_id, dataset_id, assigned_investigator_id, account_id, fraud_category, suspect_source)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, case_id AS "caseId", status`,
        [complaint.id, dataset.id, investigatorKey, suspect.id, (complaint.category || complaint.title).slice(0, 100), suspect.source])).rows[0];
    } catch (err) {
      if (err.code === '23505') throw new AppError(409, 'CASE_EXISTS', 'This complaint already has an open case.');
      throw err;
    }
    await record(client, made.id, investigatorKey, made.caseId, 'CASE_CREATED', suspect.note);
    return { caseId: made.caseId, status: made.status };
  });
}

export async function updateCase(db, investigatorId, caseId, body = {}) {
  if (!['OPEN', 'CLOSED'].includes(body.status)) throw new AppError(400, 'VALIDATION_ERROR', 'Status must be OPEN or CLOSED.');
  const remark = readRemark(body.remark);
  const { id } = await findCase(db, caseId);
  return inTransaction(db, investigatorId, async (client, investigatorKey) => {
    const current = (await client.query('SELECT status FROM cases WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (current.status === body.status && !remark) return { caseId, status: current.status };
    if (current.status !== body.status && !remark) {
      throw new AppError(400, 'VALIDATION_ERROR', 'A remark is required to close or reopen a case.');
    }
    const action = current.status === body.status ? 'CASE_UPDATED' : body.status === 'CLOSED' ? 'CASE_CLOSED' : 'CASE_REOPENED';
    try {
      await client.query(
        `UPDATE cases SET status = $2::text,
           closed_at = CASE WHEN $2::text = 'CLOSED' THEN COALESCE(closed_at, now()) END WHERE id = $1`, [id, body.status]);
    } catch (err) {
      if (err.code === '23505') throw new AppError(409, 'CASE_EXISTS', 'This complaint already has another open case.');
      throw err;
    }
    await record(client, id, investigatorKey, caseId, action, remark);
    return { caseId, status: body.status };
  });
}

export const caseReportPreview = async (db, caseId) => buildReport(db, await findCase(db, caseId));

export async function caseReport(db, config, investigatorId, caseId) {
  const item = await findCase(db, caseId);
  if (!config.analysisUrl) throw new AppError(503, 'REPORT_UNAVAILABLE', 'The report service is not set up.');
  const payload = await buildReport(db, item);
  let response, bytes;
  try {
    response = await fetch(`${config.analysisUrl}/internal/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Secret': config.analysisSecret },
      body: JSON.stringify(payload), redirect: 'error', signal: AbortSignal.timeout(config.analysisTimeoutMs),
    });
    bytes = Buffer.from(await response.arrayBuffer());
  } catch {
    throw new AppError(503, 'REPORT_UNAVAILABLE', 'The report service is not reachable. Start the Python service.');
  }
  if (!response.ok || bytes.subarray(0, 4).toString() !== '%PDF') {
    console.error(`Report for ${caseId} failed (${response.status}): ${bytes.toString().slice(0, 300)}`);
    throw new AppError(502, 'REPORT_FAILED', 'The report could not be generated.');
  }
  await inTransaction(db, investigatorId, (client, key) => record(client, item.id, key, caseId, 'REPORT_GENERATED'));
  return bytes;
}
