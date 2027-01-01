// The case report. The preview and the PDF are both made from this one object.
import { findDatasetRow, listTransactions } from '../repositories/analysisViews.js';

export const DEFAULT_TITLE = 'Investigation Report';
export const DISCLAIMER = 'This report is generated using automated transaction analysis and investigation data. It indicates suspicious patterns and does not constitute proof of fraud.';
const LIMIT = 6;
const MAX_TRANSFERS = 200;
const sentence = (text) => `${text.trim().replace(/[.!?]+$/, '')}.`;

// One row per sender and receiver pair, reported transaction first, then largest.
function group(transactions, reportedId) {
  const rows = new Map();
  for (const t of transactions) {
    const key = JSON.stringify([t.source, t.target]);
    const row = rows.get(key) ?? { from: t.source, to: t.target, amount: 0, count: 0, reported: false };
    row.amount = Math.round((row.amount + t.amount) * 100) / 100;
    row.count += 1;
    row.reported ||= Boolean(reportedId) && t.id.toLowerCase() === reportedId;
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.reported - a.reported || b.amount - a.amount);
}

export function moneyTrail(transactions, suspect, transactionId) {
  const reportedId = (transactionId ?? '').trim().toLowerCase();
  const into = transactions.filter((t) => t.target === suspect && t.source !== suspect);
  const lastSent = new Map();
  for (const t of into) {
    const at = Date.parse(t.timestamp);
    lastSent.set(t.source, Math.max(at, lastSent.get(t.source) ?? at));
  }
  // Money a sender received before it last paid the suspect.
  const earlier = transactions.filter((t) => t.source !== suspect && t.source !== t.target
    && lastSent.has(t.target) && Date.parse(t.timestamp) <= lastSent.get(t.target));
  const out = transactions.filter((t) => t.source === suspect && t.target !== suspect);
  return [['Earlier transfers to the senders', earlier], ['Into the suspect account', into], ['Sent on by the suspect account', out]]
    .map(([title, list]) => {
      const rows = group(list, reportedId);
      return { title, rows: rows.slice(0, LIMIT), more: Math.max(0, rows.length - LIMIT) };
    }).filter((stage) => stage.rows.length);
}

// Money into and out of the suspect account, with the transfers themselves.
function activity(transactions, suspect, transactionId) {
  const reportedId = (transactionId ?? '').trim().toLowerCase();
  const own = transactions.filter((t) => t.source === suspect || t.target === suspect);
  const side = (list, other) => ({
    count: list.length,
    amount: Math.round(list.reduce((sum, t) => sum + t.amount, 0) * 100) / 100,
    accounts: new Set(list.map((t) => t[other])).size,
  });
  return {
    received: side(own.filter((t) => t.target === suspect), 'source'),
    sent: side(own.filter((t) => t.source === suspect), 'target'),
    first: own[0]?.timestamp ?? null,
    last: own.at(-1)?.timestamp ?? null,
    reportedFound: Boolean(reportedId) && transactions.some((t) => t.id.toLowerCase() === reportedId),
    transfers: own.slice(0, MAX_TRANSFERS).map((t) => ({
      id: t.id, from: t.source, to: t.target, amount: t.amount, timestamp: t.timestamp,
      reported: Boolean(reportedId) && t.id.toLowerCase() === reportedId,
    })),
    more: Math.max(0, own.length - MAX_TRANSFERS),
  };
}

// Statements that follow directly from the stored data.
function findingsOf(account, analysed, transactionId) {
  if (!account) return ['No suspect account is linked to this case.'];
  if (!analysed.transfers.length) return [`No transfers are recorded for ${account}.`];
  const { received, sent } = analysed;
  const rupees = (n) => `Rs. ${n.toLocaleString('en-IN')}`;
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return [
    `${account} received ${rupees(received.amount)} in ${count(received.count, 'transfer')} from ${count(received.accounts, 'account')}.`,
    `${account} sent ${rupees(sent.amount)} in ${count(sent.count, 'transfer')} to ${count(sent.accounts, 'account')}.`,
    !transactionId ? 'The complaint has no transaction ID.'
      : analysed.reportedFound ? `The reported transaction ${transactionId} is in the analysed dataset.`
        : `The reported transaction ${transactionId} is not in the analysed dataset.`,
  ];
}

const lines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);

// What an investigator saved for this case, if anything.
export const savedReport = async (db, caseKey) => (await db.query(
  `SELECT r.title, r.findings, r.reasons, r.remarks, r.recommended_action AS "recommendedAction", r.conclusion,
          r.version, i.investigator_id AS "updatedBy", r.updated_at AS "updatedAt"
   FROM case_reports r JOIN investigators i ON i.id = r.updated_by WHERE r.case_id = $1`, [caseKey])).rows[0] ?? null;

// `item` is the case row from services/cases.js.
export async function buildReport(db, item) {
  const complaint = (await db.query(
    `SELECT u.name AS complainant, u.email, p.mobile, c.title, c.category, c.description, c.status,
            to_char(c.incident_date, 'YYYY-MM-DD') AS "incidentDate",
            c.amount::float8 AS amount, c.transaction_id AS "transactionId"
     FROM complaints c JOIN users u ON u.id = c.user_id LEFT JOIN user_profiles p ON p.user_id = u.id
     WHERE c.complaint_id = $1`, [item.complaintId])).rows[0] ?? {};
  const history = (await db.query(
    `SELECT h.action, i.investigator_id AS by, h.created_at AS at, h.remark
     FROM case_history h JOIN investigators i ON i.id = h.investigator_id JOIN cases k ON k.id = h.case_id
     WHERE k.case_id = $1 ORDER BY h.id`, [item.caseId])).rows;
  const evidence = (await db.query(
    `SELECT e.evidence_id AS "evidenceId", e.original_name AS "fileName", e.mime_type AS "fileType",
            e.size_bytes AS size, e.uploaded_at AS "uploadedAt", e.description
     FROM evidence e JOIN complaints c ON c.id = e.complaint_id
     WHERE c.complaint_id = $1 AND e.deleted_at IS NULL ORDER BY e.id`, [item.complaintId])).rows;

  const dataset = item.datasetId ? await findDatasetRow(db, item.datasetId) : null;
  let result = {};
  let transactions = [];
  if (dataset && item.accountReference) {
    result = (await db.query(
      `SELECT r.risk_score AS "riskScore", r.risk_level AS "riskLevel",
              COALESCE((SELECT json_agg(x.explanation ORDER BY x.grp, x.rank, x.key) FROM (
                 SELECT 0 AS grp, CASE t.severity WHEN 'CRITICAL' THEN 0 WHEN 'HIGH' THEN 1 ELSE 2 END AS rank, t.rule_id AS key, t.explanation
                 FROM rule_evaluation_results v JOIN triggered_rules t ON t.evaluation_id = v.id
                 JOIN datasets d ON d.dataset_id = v.dataset_id WHERE d.id = a.dataset_id AND v.account_id = a.account_ref
                 UNION ALL
                 SELECT 1, e.id, '', e.explanation FROM risk_explanations e WHERE e.risk_result_id = r.id) x), '[]') AS reasons
       FROM latest_account_risk r JOIN accounts a ON a.id = r.account_id
       WHERE r.dataset_id = $1 AND a.account_ref = $2`, [dataset.id, item.accountReference])).rows[0] ?? {};
    transactions = await listTransactions(db, dataset.id);
  }
  const score = result.riskScore ?? null;
  let reasons = [...new Set((result.reasons ?? []).map(sentence))];
  if (!reasons.length) {
    reasons = [!item.accountReference ? 'No suspect account is linked to this case.'
      : score === null ? 'No risk score is available for this account, so no reason for suspicion is recorded.'
        : 'The analysis recorded no specific reason for this account.'];
  }
  const analysed = activity(item.accountReference ? transactions : [], item.accountReference, complaint.transactionId);
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  // The generated text, replaced by the investigator's wherever one was saved.
  const saved = await savedReport(db, item.id);
  const system = {
    title: DEFAULT_TITLE,
    findings: findingsOf(item.accountReference, analysed, complaint.transactionId).join('\n'),
    reasons: reasons.join('\n'),
  };
  const form = {
    title: saved?.title ?? system.title,
    findings: saved?.findings ?? system.findings,
    reasons: saved?.reasons ?? system.reasons,
    remarks: saved?.remarks ?? '',
    recommendedAction: saved?.recommendedAction ?? '',
    conclusion: saved?.conclusion ?? '',
  };
  return {
    title: form.title,
    form,
    system,
    remarks: form.remarks,
    recommendedAction: form.recommendedAction,
    conclusion: form.conclusion,
    revision: {
      version: saved?.version ?? 0, updatedBy: saved?.updatedBy ?? null, updatedAt: saved?.updatedAt ?? null,
      edited: ['title', 'findings', 'reasons'].filter((name) => saved?.[name] != null),
    },
    reportId: `RPT-${item.caseId}-${day.replaceAll('-', '')}`,
    generatedOn: day,
    caseId: item.caseId,
    status: item.status,
    createdAt: item.createdAt,
    investigator: item.assignedInvestigator,
    fraudCategory: item.fraudCategory,
    datasetId: item.datasetId ?? null,
    complaint: {
      complaintId: item.complaintId, complainant: complaint.complainant ?? null,
      amount: complaint.amount ?? null, transactionId: complaint.transactionId ?? null,
      email: complaint.email ?? null, mobile: complaint.mobile ?? null, title: complaint.title ?? null,
      category: complaint.category ?? null, description: complaint.description ?? null,
      status: complaint.status ?? null, incidentDate: complaint.incidentDate ?? null,
    },
    suspect: { account: item.accountReference ?? null, riskScore: score, riskLevel: score === null ? null : result.riskLevel },
    reasons: lines(form.reasons),
    trail: item.accountReference ? moneyTrail(transactions, item.accountReference, complaint.transactionId) : [],
    analysis: analysed,
    findings: lines(form.findings),
    history,
    evidence,
    disclaimer: DISCLAIMER,
  };
}
