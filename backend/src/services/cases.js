// Investigation cases and their PDF report.
import { findDatasetRow } from '../repositories/analysisViews.js';
import { findInvestigatorKey } from '../repositories/investigator.js';
import { AppError } from '../utils/AppError.js';
import { buildReport } from './report.js';
import { renderReport } from './reportPdf.js';
import { readReportEdit, REPORT_FIELDS } from '../validators/report.js';

const notFound = () => new AppError(404, 'NOT_FOUND', 'Case not found.');

const SELECT = `
  SELECT k.id, k.case_id AS "caseId", k.status, k.suspect_source AS "suspectSource", c.complaint_id AS "complaintId", d.dataset_id AS "datasetId",
         a.account_ref AS "accountReference", t.transaction_ref AS "transactionId", k.fraud_category AS "fraudCategory", r.risk_score AS "riskScore",
         r.risk_level AS "riskLevel", i.investigator_id AS "assignedInvestigator",
         (SELECT count(*)::int FROM transactions n WHERE n.dataset_id = k.dataset_id) AS "transactionCount",
         k.created_at AS "createdAt", k.updated_at AS "updatedAt"
  FROM cases k
  JOIN complaints c ON c.id = k.complaint_id
  JOIN investigators i ON i.id = k.assigned_investigator_id
  LEFT JOIN datasets d ON d.id = k.dataset_id
  LEFT JOIN accounts a ON a.id = k.account_id
  LEFT JOIN transactions t ON t.id = k.transaction_id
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

// Finds the complaint's transaction across every dataset. The same ID may be in
// several uploads, so prefer the same amount, then an analysed file, then the newest.
const MATCH = `
  SELECT d.dataset_id AS "datasetId", d.status AS "datasetStatus", t.transaction_ref AS "transactionId",
         f.account_ref AS "fromAccount", a.account_ref AS "suspectAccount", t.amount::float8 AS amount,
         (t.amount = c.amount) AS "amountMatches", r.risk_score AS "riskScore", r.risk_level AS "riskLevel"
  FROM complaints c
  JOIN transactions t ON lower(t.transaction_ref) = lower(btrim(c.transaction_id))
  JOIN datasets d ON d.id = t.dataset_id
  JOIN accounts f ON f.id = t.from_account_id
  JOIN accounts a ON a.id = t.to_account_id
  LEFT JOIN latest_account_risk r ON r.account_id = a.id
  WHERE c.complaint_id = $1
  ORDER BY (t.amount = c.amount) DESC, (d.status = 'COMPLETED') DESC,
           (t.transaction_ref = btrim(c.transaction_id)) DESC, d.id DESC, t.id
  LIMIT 1`;

const findMatch = async (db, complaintId) => (await db.query(MATCH, [complaintId])).rows[0] ?? null;

export async function matchComplaint(db, complaintId) {
  const id = String(complaintId ?? '').trim();
  if (!/^CMP\d{3,19}$/.test(id)) throw new AppError(400, 'VALIDATION_ERROR', 'A valid complaintId is required.');
  const found = (await db.query('SELECT transaction_id FROM complaints WHERE complaint_id = $1', [id])).rows[0];
  if (!found) throw new AppError(404, 'NOT_FOUND', 'Complaint not found.');
  return { complaintTransactionId: found.transaction_id, match: await findMatch(db, id) };
}

const findTransaction = async (db, datasetKey, ref) => (await db.query(
  `SELECT id, transaction_ref AS ref, from_account_id AS "fromId", to_account_id AS "toId"
   FROM transactions WHERE dataset_id = $1 AND lower(transaction_ref) = lower($2)
   ORDER BY (transaction_ref = $2) DESC, id LIMIT 1`, [datasetKey, ref])).rows[0];

// Transactions of one dataset whose ID contains the search text, for the form's suggestions.
export async function datasetTransactions(db, datasetId, search) {
  const dataset = await findDatasetRow(db, String(datasetId ?? '').trim().toUpperCase());
  const term = String(search ?? '').trim().replaceAll('\u0000', '').slice(0, 100);
  const { rows } = await db.query(
    `SELECT t.transaction_ref AS "transactionId", f.account_ref AS "fromAccount", a.account_ref AS "toAccount",
            t.amount::float8 AS amount
     FROM transactions t
     JOIN accounts f ON f.id = t.from_account_id
     JOIN accounts a ON a.id = t.to_account_id
     WHERE t.dataset_id = $1 AND strpos(lower(t.transaction_ref), lower($2)) > 0
     ORDER BY (lower(t.transaction_ref) = lower($2)) DESC, t.id LIMIT 50`, [dataset.id, term]);
  return { datasetId: dataset.datasetId, transactions: rows };
}

// The suspect is the account that received the complaint's transaction, not the
// highest score in the whole file. The investigator may name an account instead.
async function findSuspect(client, dataset, complaintRef, typed, chosen) {
  const datasetKey = dataset.id;
  const complaintTx = (complaintRef ?? '').trim();
  // A transaction named on the form must exist in this dataset; choosing an account does not skip this.
  if (typed) {
    const tx = await findTransaction(client, datasetKey, typed);
    if (!tx) {
      throw new AppError(422, 'TRANSACTION_NOT_FOUND',
        `Transaction ${typed.slice(0, 100)} is not in dataset ${dataset.datasetId}.`);
    }
    let id = tx.toId;
    if (chosen) {
      const account = (await client.query(
        'SELECT id FROM accounts WHERE dataset_id = $1 AND account_ref = $2', [datasetKey, chosen])).rows[0];
      if (!account || ![tx.fromId, tx.toId].includes(account.id)) {
        throw new AppError(400, 'VALIDATION_ERROR', `Account ${chosen.slice(0, 100)} is not part of transaction ${tx.ref}.`);
      }
      id = account.id;
    }
    const fromComplaint = !chosen && tx.ref.toLowerCase() === complaintTx.toLowerCase();
    return {
      id, transactionKey: tx.id, source: fromComplaint ? 'COMPLAINT_TRANSACTION' : 'MANUAL',
      note: fromComplaint ? null : `Transaction ${tx.ref} was selected manually.`,
    };
  }
  if (chosen) {
    const account = (await client.query(
      'SELECT id FROM accounts WHERE dataset_id = $1 AND account_ref = $2', [datasetKey, chosen])).rows[0];
    if (!account) throw new AppError(400, 'VALIDATION_ERROR', `Account ${chosen.slice(0, 100)} is not in this dataset.`);
    return { id: account.id, source: 'MANUAL', note: `Suspect ${chosen} was selected manually.` };
  }
  const paid = complaintTx && await findTransaction(client, datasetKey, complaintTx);
  if (!paid) {
    // 422 tells the form to offer the list of accounts.
    throw new AppError(422, 'TRANSACTION_NOT_FOUND',
      complaintTx
        ? `The complaint's transaction ID ${complaintTx} is not in this dataset (${dataset.datasetId}). Enter a transaction ID from this dataset, or select the suspect account.`
        : 'This complaint has no transaction ID. Enter a transaction ID from this dataset, or select the suspect account.');
  }
  return { id: paid.toId, transactionKey: paid.id, source: 'COMPLAINT_TRANSACTION', note: null };
}

export async function createCase(db, investigatorId, body = {}) {
  const complaintId = String(body.complaintId ?? '').trim();
  let datasetId = String(body.datasetId ?? '').trim().toUpperCase();
  const typed = String(body.transactionId ?? '').trim().replaceAll('\u0000', '');
  const chosen = String(body.accountReference ?? '').trim().replaceAll('\u0000', '');
  if (!complaintId) throw new AppError(400, 'VALIDATION_ERROR', 'complaintId is required.');
  if (!datasetId) {
    // No dataset named: use the one that holds the complaint's transaction.
    if (chosen || typed) throw new AppError(400, 'VALIDATION_ERROR', 'datasetId is required when a transaction or account is selected manually.');
    const { match } = await matchComplaint(db, complaintId);
    if (!match) {
      throw new AppError(422, 'TRANSACTION_NOT_FOUND',
        "The complaint's transaction ID is not in any uploaded dataset. Enter a dataset ID and select the suspect account.");
    }
    datasetId = match.datasetId;
  }
  const dataset = await findDatasetRow(db, datasetId);
  return inTransaction(db, investigatorId, async (client, investigatorKey) => {
    const complaint = (await client.query(
      'SELECT id, category, title, transaction_id FROM complaints WHERE complaint_id = $1 FOR UPDATE', [complaintId])).rows[0];
    if (!complaint) throw new AppError(404, 'NOT_FOUND', 'Complaint not found.');
    const suspect = await findSuspect(client, dataset, complaint.transaction_id, typed, chosen);
    let made;
    try {
      made = (await client.query(
        `INSERT INTO cases (complaint_id, dataset_id, assigned_investigator_id, account_id, fraud_category, suspect_source, transaction_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, case_id AS "caseId", status`,
        [complaint.id, dataset.id, investigatorKey, suspect.id, (complaint.category || complaint.title).slice(0, 100), suspect.source, suspect.transactionKey ?? null])).rows[0];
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

// Saves the investigator's own text. `version` stops one save from silently replacing another.
export async function saveReport(db, investigatorId, caseId, body) {
  const { version, changes } = readReportEdit(body);
  const item = await findCase(db, caseId);
  await inTransaction(db, investigatorId, async (client, investigatorKey) => {
    await client.query('SELECT 1 FROM cases WHERE id = $1 FOR UPDATE', [item.id]);
    const current = await buildReport(client, item);
    const changed = REPORT_FIELDS.filter(([name]) => name in changes && changes[name] !== current.form[name]);
    if (!changed.length) return;
    if (version !== current.revision.version) {
      throw new AppError(409, 'REPORT_CHANGED', 'This report was changed by someone else. Close this and open it again.');
    }
    const values = REPORT_FIELDS.map(([name]) => {
      const value = name in changes ? changes[name]
        : name in current.system && !current.revision.edited.includes(name) ? null : current.form[name];
      // Empty or unchanged system text is stored as NULL, so the generated text is shown.
      return name in current.system && (value === '' || value === current.system[name]) ? null : value;
    });
    const columns = REPORT_FIELDS.map(([, column]) => column);
    await client.query(
      `INSERT INTO case_reports (case_id, updated_by, ${columns.join(', ')})
       VALUES ($1, $2, ${columns.map((_, i) => `$${i + 3}`).join(', ')})
       ON CONFLICT (case_id) DO UPDATE SET updated_by = excluded.updated_by, version = case_reports.version + 1,
         ${columns.map((column) => `${column} = excluded.${column}`).join(', ')}`,
      [item.id, investigatorKey, ...values]);
    await client.query(
      `INSERT INTO audit_logs (actor_investigator_id, action, entity_type, entity_id, details)
       VALUES ($1, 'REPORT_EDITED', 'case', $2, $3)`,
      [investigatorKey, caseId, { fields: changed.map(([name]) => name) }]);
  });
  return buildReport(db, item);
}

// The PDF is made here, so a download does not depend on the Python service.
export async function caseReport(db, investigatorId, caseId) {
  const item = await findCase(db, caseId);
  const bytes = await renderReport(await buildReport(db, item));
  await inTransaction(db, investigatorId, (client, key) => record(client, item.id, key, caseId, 'REPORT_GENERATED'));
  return bytes;
}
