// The concise case report. The preview and the PDF are both made from this one object.
import { findDatasetRow, listTransactions } from '../repositories/analysisViews.js';

export const DISCLAIMER = 'This report is generated using automated transaction analysis and investigation data. It indicates suspicious patterns and does not constitute proof of fraud.';
const LIMIT = 6;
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

// `item` is the case row from services/cases.js.
export async function buildReport(db, item) {
  const complaint = (await db.query(
    `SELECT u.name AS complainant, c.amount::float8 AS amount, c.transaction_id AS "transactionId"
     FROM complaints c JOIN users u ON u.id = c.user_id WHERE c.complaint_id = $1`, [item.complaintId])).rows[0] ?? {};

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
  let reasons = (result.reasons ?? []).slice(0, 3).map(sentence);
  if (!reasons.length) {
    reasons = [!item.accountReference ? 'No suspect account is linked to this case.'
      : score === null ? 'No risk score is available for this account, so no reason for suspicion is recorded.'
        : 'The analysis recorded no specific reason for this account.'];
  }
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return {
    reportId: `RPT-${item.caseId}-${day.replaceAll('-', '')}`,
    generatedOn: day,
    caseId: item.caseId,
    status: item.status,
    complaint: {
      complaintId: item.complaintId, complainant: complaint.complainant ?? null,
      amount: complaint.amount ?? null, transactionId: complaint.transactionId ?? null,
    },
    suspect: { account: item.accountReference ?? null, riskScore: score, riskLevel: score === null ? null : result.riskLevel },
    reasons,
    trail: item.accountReference ? moneyTrail(transactions, item.accountReference, complaint.transactionId) : [],
    disclaimer: DISCLAIMER,
  };
}
