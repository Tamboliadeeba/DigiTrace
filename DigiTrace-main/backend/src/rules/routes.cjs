const express = require('express');
const { RULE, loadRules } = require('./store.cjs');

const fail = (status, message) => Object.assign(new Error(message), { status });
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'Unexpected server error' });
});

const RESULTS = `SELECT e.account_id AS "accountId", e.ml_score::float AS "riskScore", e.ml_level AS "riskLevel",
 e.combined_score::float AS "combinedScore", e.combined_level AS "combinedLevel", e.highest_severity AS "highestSeverity",
 COALESCE(json_agg(json_build_object('ruleId', t.rule_id, 'name', r.name, 'severity', t.severity,
 'explanation', t.explanation, 'observed', t.observed, 'transactionIds', t.transaction_ids)
 ORDER BY t.rule_id) FILTER (WHERE t.rule_id IS NOT NULL), '[]') AS triggered
 FROM rule_evaluation_results e LEFT JOIN triggered_rules t ON t.evaluation_id = e.id
 LEFT JOIN fraud_detection_rules r ON r.rule_id = t.rule_id`;

// canManage(req) -> true only for rule administrators. audit(client, entry) writes your Phase 17 audit log.
module.exports = function ruleRoutes({ pool, auth, canManage = () => false, getInvestigatorId, audit }) {
  if (!pool || !auth?.length || !getInvestigatorId || !audit) throw new Error('ruleRoutes needs pool, auth, getInvestigatorId and audit');
  const rules = express.Router();
  const results = express.Router({ mergeParams: true });
  rules.use(auth, express.json());

  rules.get('/', wrap(async (req, res) => res.json({ rules: await loadRules(pool), canManage: !!canManage(req) })));

  rules.get('/statistics', wrap(async (req, res) => {
    const { rows } = await pool.query(`SELECT
      (SELECT count(*)::int FROM fraud_detection_rules) AS total,
      (SELECT count(*)::int FROM fraud_detection_rules WHERE enabled) AS active,
      (SELECT count(*)::int FROM fraud_detection_rules WHERE NOT enabled) AS disabled,
      (SELECT count(DISTINCT rule_id)::int FROM triggered_rules) AS "rulesTriggered",
      (SELECT count(*)::int FROM triggered_rules WHERE severity IN ('HIGH','CRITICAL')) AS "highFindings"`);
    res.json(rows[0]);
  }));

  rules.get('/:ruleId', wrap(async (req, res) => {
    const { rows } = await pool.query(`SELECT ${RULE} FROM fraud_detection_rules WHERE rule_id = $1`, [req.params.ruleId]);
    if (!rows.length) throw fail(404, 'Rule not found');
    const matches = await pool.query('SELECT count(*)::int AS n FROM triggered_rules WHERE rule_id = $1', [req.params.ruleId]);
    const history = await pool.query(
      `SELECT changed_by AS "by", previous, next, changed_at AS "at" FROM rule_configuration_history WHERE rule_id = $1 ORDER BY id DESC`,
      [req.params.ruleId]);
    res.json({ ...rows[0], matches: matches.rows[0].n, history: history.rows });
  }));

  const update = (pick) => wrap(async (req, res) => {
    if (!canManage(req)) throw fail(403, 'Rule administration permission required');
    const change = pick(req.body || {});
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(`SELECT ${RULE} FROM fraud_detection_rules WHERE rule_id = $1 FOR UPDATE`, [req.params.ruleId]);
      if (!rows.length) throw fail(404, 'Rule not found');
      const old = rows[0];
      const next = { description: old.description, params: old.params, enabled: old.enabled, ...change };
      for (const [k, v] of Object.entries(change.params || {})) {
        if (!Object.hasOwn(old.params, k) || typeof v !== 'number' || !Number.isFinite(v) || v <= 0) throw fail(400, `Invalid threshold: ${k}`);
      }
      next.params = { ...old.params, ...change.params };
      const previous = { description: old.description, params: old.params, enabled: old.enabled };
      await client.query('UPDATE fraud_detection_rules SET description=$2, params=$3, enabled=$4, updated_at=now() WHERE rule_id=$1',
        [old.ruleId, next.description, JSON.stringify(next.params), next.enabled]);
      const by = getInvestigatorId(req);
      await client.query('INSERT INTO rule_configuration_history (rule_id,changed_by,previous,next) VALUES ($1,$2,$3,$4)',
        [old.ruleId, by, JSON.stringify(previous), JSON.stringify(next)]);
      await audit(client, { action: 'FRAUD_RULE_UPDATED', by, ruleId: old.ruleId, previous, next });
      await client.query('COMMIT');
      res.json({ ruleId: old.ruleId, ...next });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  });

  rules.patch('/:ruleId', update(({ description, params }) => {
    const change = {};
    if (description !== undefined) {
      if (typeof description !== 'string' || !description.trim() || description.length > 500) throw fail(400, 'Invalid description');
      change.description = description.trim();
    }
    if (params !== undefined) {
      if (!params || typeof params !== 'object' || Array.isArray(params)) throw fail(400, 'Invalid params');
      change.params = params;
    }
    if (!Object.keys(change).length) throw fail(400, 'Nothing to update');
    return change;
  }));
  rules.patch('/:ruleId/status', update(({ enabled }) => {
    if (typeof enabled !== 'boolean') throw fail(400, 'enabled must be true or false');
    return { enabled };
  }));

  results.get(['/rule-results', '/accounts/:accountId/rule-results'], auth, wrap(async (req, res) => {
    const { datasetId, accountId } = req.params;
    const values = accountId ? [datasetId, accountId] : [datasetId];
    const { rows } = await pool.query(
      `${RESULTS} WHERE e.dataset_id = $1 ${accountId ? 'AND e.account_id = $2' : ''} GROUP BY e.id ORDER BY e.combined_score DESC NULLS LAST`, values);
    if (!rows.length) throw fail(404, 'No rule results found. The dataset may not be analyzed yet.');
    res.json(accountId ? rows[0] : { datasetId, accounts: rows });
  }));
  return { rules, results };
};
