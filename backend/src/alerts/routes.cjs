const express = require('express');
const { canTransition, TRANSITIONS, SEVERITIES } = require('./rules.cjs');

const COLS = `id, alert_type AS "alertType", severity, title, description, dataset_id AS "datasetId",
 account_id AS "accountId", transaction_id AS "transactionId", risk_score::float AS "riskScore",
 risk_level AS "riskLevel", status, source_reference AS "sourceReference",
 created_at AS "createdAt", updated_at AS "updatedAt", resolved_at AS "resolvedAt"`;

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
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = await pool.query(`SELECT count(*)::int AS n FROM alerts ${clause}`, values);
    const { rows } = await pool.query(
      `SELECT ${COLS} FROM alerts ${clause} ORDER BY created_at DESC, id DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, (page - 1) * limit]);
    res.json({ alerts: rows, total: total.rows[0].n, page, limit });
  }));

  router.get('/statistics', wrap(async (req, res) => {
    const group = async (col) => Object.fromEntries(
      (await pool.query(`SELECT ${col} AS k, count(*)::int AS n FROM alerts GROUP BY ${col}`)).rows.map((r) => [r.k, r.n]));
    const recent = await pool.query(`SELECT count(*)::int AS n FROM alerts WHERE created_at > now() - interval '24 hours'`);
    res.json({ bySeverity: await group('severity'), byStatus: await group('status'), byType: await group('alert_type'), last24Hours: recent.rows[0].n });
  }));

  router.get('/:alertId', wrap(async (req, res) => {
    const id = checkId(req.params.alertId);
    const { rows } = await pool.query(`SELECT ${COLS} FROM alerts WHERE id = $1`, [id]);
    if (!rows.length) throw fail(404, 'Alert not found');
    const history = await pool.query(
      `SELECT action, previous_value AS "previousValue", new_value AS "newValue", investigator_id AS "investigatorId",
       remarks, created_at AS "at" FROM alert_history WHERE alert_id = $1 ORDER BY id`, [id]);
    res.json({ ...rows[0], history: history.rows });
  }));

  router.patch('/:alertId/status', wrap(async (req, res) => {
    const id = checkId(req.params.alertId);
    const { status, remarks } = req.body || {};
    if (!Object.hasOwn(TRANSITIONS, status || '')) throw fail(400, 'Invalid status');
    if (remarks && (typeof remarks !== 'string' || remarks.length > 1000)) throw fail(400, 'Invalid remarks');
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
         VALUES ($1,'STATUS_CHANGED',$2,$3,$4,$5)`, [id, previous, status, getInvestigatorId(req), remarks || null]);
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
