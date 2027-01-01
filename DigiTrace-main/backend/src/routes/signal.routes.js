// Alerts, fraud rules and model monitoring.
import { Router } from 'express';
import alertRoutes from '../alerts/routes.cjs';
import ruleRoutes from '../rules/routes.cjs';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { AppError } from '../utils/AppError.js';

const VERSIONS = `
  SELECT v.version AS "versionId", v.description AS algorithm, v.trained_at AS "trainedAt",
         m.extra_metrics AS metrics, m.evaluated_at AS "evaluatedAt",
         CASE WHEN row_number() OVER (ORDER BY v.trained_at DESC NULLS LAST, v.id DESC) = 1 THEN 'ACTIVE' ELSE 'INACTIVE' END AS status
  FROM model_versions v
  LEFT JOIN LATERAL (SELECT * FROM model_metrics WHERE model_version_id = v.id ORDER BY evaluated_at DESC LIMIT 1) m ON true
  ORDER BY v.trained_at DESC NULLS LAST, v.id DESC`;

export function signalRoutes(config, db) {
  const router = Router();
  const auth = [requireAuth(config), requireRole('investigator')];
  const getInvestigatorId = (req) => req.user.id;

  router.use('/investigator/alerts', alertRoutes({ pool: db ?? {}, auth, getInvestigatorId }));

  const { rules, results } = ruleRoutes({
    pool: db ?? {}, auth, getInvestigatorId,
    canManage: (req) => config.ruleAdmins.includes(req.user.id),
    audit: (client, entry) => client.query(
      `INSERT INTO audit_logs (actor_investigator_id, action, entity_type, entity_id, details)
       SELECT id, $2, 'fraud_rule', $3, $4 FROM investigators WHERE investigator_id = $1`,
      [entry.by, entry.action, entry.ruleId, JSON.stringify({ previous: entry.previous, next: entry.next })]),
  });
  router.use('/investigator/fraud-rules', rules);
  router.use('/datasets/:datasetId', results);

  const versions = async () => (await db.query(VERSIONS)).rows;
  router.get('/model/overview', ...auth, async (req, res) => {
    const active = (await versions())[0] ?? null;
    const total = (await db.query('SELECT count(*)::int AS n FROM account_risk_results')).rows[0].n;
    res.json({ active, statistics: { total }, driftStatus: null, canManage: false });
  });
  router.get('/model/versions', ...auth, async (req, res) => { res.json({ versions: await versions() }); });
  router.get('/model/versions/:versionId', ...auth, async (req, res) => {
    const version = (await versions()).find((v) => v.versionId === req.params.versionId);
    if (!version) throw new AppError(404, 'NOT_FOUND', 'Model version not found.');
    res.json({ ...version, evaluations: version.metrics ? [{ split: version.metrics.evaluationData ?? 'test', metrics: version.metrics }] : [] });
  });
  router.get('/model/drift', ...auth, (req, res) => { res.json({ results: [], checkedAt: null }); });
  return router;
}
