const express = require('express');
const { canTransition, TRANSITIONS, SEVERITIES } = require('./rules.cjs');

const COLS = `id, alert_type AS "alertType", severity, title, description, dataset_id AS "datasetId",
 account_id AS "accountId", transaction_id AS "transactionId", risk_score::float AS "riskScore",
 risk_level AS "riskLevel", category, case_id AS "caseId", status, source_reference AS "sourceReference",
 created_at AS "createdAt", updated_at AS "updatedAt", resolved_at AS "resolvedAt"`;

// Read model: adds the filter category and the case opened on the same dataset account (open case first).
const SOURCE = `(SELECT al.*,
  CASE WHEN al.alert_type <> 'DATASET_ANALYSIS' THEN al.alert_type
       WHEN al.title LIKE 'Analysis completed:%' THEN 'ANALYSIS_COMPLETED'
       WHEN al.title LIKE 'Analysis failed:%' THEN 'ANALYSIS_FAILED'
       ELSE 'ANALYSIS_ISSUE' END AS category,
  linked.case_id
 FROM alerts al
 LEFT JOIN LATERAL (
   SELECT c.case_id FROM cases c
   JOIN datasets d ON d.id = c.dataset_id
   JOIN accounts ac ON ac.id = c.account_id
   WHERE d.dataset_id = al.dataset_id AND ac.account_ref = al.account_id
   ORDER BY (c.status = 'OPEN') DESC, c.created_at DESC LIMIT 1
 ) linked ON true
 WHERE al.alert_type <> 'DATASET_ANALYSIS') AS a`;
const CATEGORIES = ['HIGH_RISK_ACCOUNT', 'SUSPICIOUS_TRANSACTION', 'SUSPICIOUS_NETWORK', 'ANALYSIS_COMPLETED', 'ANALYSIS_FAILED', 'ANALYSIS_ISSUE'];

const fail = (status, message) => Object.assign(new Error(message), { status });
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'Unexpected server error' });
});
const checkId = (id) => { if (!/^\d{1,15}$/.test(id)) throw fail(400, 'Invalid alert id'); return id; };

// auth: your existing middlewares, e.g. [requireLogin, requireInvestigator]
module.exports = function alertRoutes({ pool, auth, getInvestigatorId }) {
  if (!pool || !auth?.length || !getInvestigatorId) throw new Error('alertRoutes needs pool, auth and getInvestigatorId');
  const router = express.Router();
  router.use(auth, express.json());

  router.get('/', wrap(async (req, res) => {
    const q = req.query;
    const page = Number(q.page || 1), limit = Number(q.limit || 20);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw fail(400, 'Invalid page or limit');
    if (q.status && !Object.hasOwn(TRANSITIONS, q.status)) throw fail(400, 'Invalid status');
    if (q.severity && !SEVERITIES.includes(q.severity)) throw fail(400, 'Invalid severity');
    if (q.category && !CATEGORIES.includes(q.category)) throw fail(400, 'Invalid category');
    if (q.search !== undefined && (typeof q.search !== 'string' || q.search.length > 100)) throw fail(400, 'Invalid search');
    const where = [], values = [];
    const add = (sql, v) => { if (v) { values.push(v); where.push(`${sql} $${values.length}`); } };
    for (const [name, v] of [['from', q.from], ['to', q.to]]) {
      if (v && Number.isNaN(Date.parse(v))) throw fail(400, `Invalid ${name} date`);
    }
    add('status =', q.status);
    add('severity =', q.severity);
    add('alert_type =', q.alertType);
    add('dataset_id =', q.datasetId);
    add('created_at >=', q.from);
    add('created_at <=', q.to);
    add('category =', q.category);
    const term = (q.search || '').trim();
    if (term) {
      values.push(`%${term.replace(/[\\%_]/g, '\\$&')}%`, term.replace(/^#/, ''));
      const like = `$${values.length - 1}`;
      where.push(`(id::text = $${values.length} OR account_id ILIKE ${like} OR case_id ILIKE ${like} OR title ILIKE ${like} OR description ILIKE ${like})`);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = await pool.query(`SELECT count(*)::int AS n FROM ${SOURCE} ${clause}`, values);
    const { rows } = await pool.query(
      `SELECT ${COLS} FROM ${SOURCE} ${clause} ORDER BY created_at DESC, id DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, (page - 1) * limit]);
    res.json({ alerts: rows, total: total.rows[0].n, page, limit });
  }));

  router.get('/statistics', wrap(async (req, res) => {
    const group = async (col) => Object.fromEntries(
      (await pool.query(`SELECT ${col} AS k, count(*)::int AS n FROM alerts WHERE alert_type <> 'DATASET_ANALYSIS' GROUP BY ${col}`)).rows.map((r) => [r.k, r.n]));
    const recent = await pool.query(`SELECT count(*)::int AS n FROM alerts WHERE alert_type <> 'DATASET_ANALYSIS' AND created_at > now() - interval '24 hours'`);
    res.json({ bySeverity: await group('severity'), byStatus: await group('status'), byType: await group('alert_type'), last24Hours: recent.rows[0].n });
  }));

  router.get('/:alertId', wrap(async (req, res) => {
    const id = checkId(req.params.alertId);
    const { rows } = await pool.query(`SELECT ${COLS} FROM ${SOURCE} WHERE id = $1`, [id]);
    if (!rows.length) throw fail(404, 'Alert not found');
    const history = await pool.query(
      `SELECT h.id, h.alert_id AS "alertId", h.action, h.previous_value AS "previousValue", h.new_value AS "newValue",
       h.investigator_id AS "investigatorId", i.name AS "investigatorName", h.remarks, h.created_at AS "at"
       FROM alert_history h LEFT JOIN investigators i ON i.investigator_id = h.investigator_id
       WHERE h.alert_id = $1 ORDER BY h.id DESC`, [id]);
    const rules = await pool.query(
      `SELECT t.rule_id AS "ruleId", f.name, t.severity, t.explanation
       FROM rule_evaluation_results e
       JOIN triggered_rules t ON t.evaluation_id = e.id
       JOIN fraud_detection_rules f ON f.rule_id = t.rule_id
       WHERE e.dataset_id = $1 AND e.account_id = $2 ORDER BY t.rule_id`,
      [rows[0].datasetId, rows[0].accountId]);
    res.json({ ...rows[0], rules: rules.rows, history: history.rows });
  }));

  router.patch('/:alertId/status', wrap(async (req, res) => {
    const id = checkId(req.params.alertId);
    const { status, remarks } = req.body || {};
    if (!Object.hasOwn(TRANSITIONS, status || '')) throw fail(400, 'Invalid status');
    const remark = typeof remarks === 'string' ? remarks.trim() : '';
    if (!remark) throw fail(400, 'A remark is required');
    if (remark.length > 1000) throw fail(400, 'The remark must be 1000 characters or fewer');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query('SELECT status FROM alerts WHERE id = $1 FOR UPDATE', [id]);
      if (!rows.length) throw fail(404, 'Alert not found');
      const previous = rows[0].status;
      if (!canTransition(previous, status)) throw fail(409, `Cannot change ${previous} to ${status}`);
      await client.query(
        `UPDATE alerts SET status = $2::text, updated_at = now(),
         resolved_at = CASE WHEN $2::text = 'RESOLVED' THEN now() ELSE resolved_at END WHERE id = $1`, [id, status]);
      await client.query(
        `INSERT INTO alert_history (alert_id,action,previous_value,new_value,investigator_id,remarks)
         VALUES ($1,'STATUS_CHANGED',$2,$3,$4,$5)`, [id, previous, status, getInvestigatorId(req), remark]);
      await client.query('COMMIT');
      res.json({ id: Number(id), status });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }));
  return router;
};
