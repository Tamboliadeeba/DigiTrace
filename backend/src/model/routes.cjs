const express = require('express');
const { randomUUID } = require('crypto');

const VERSIONS = `SELECT v.version_id AS "versionId", v.name, v.algorithm, v.status, v.training_dataset_id AS "datasetId",
 v.trained_at AS "trainedAt", v.approved_at AS "approvedAt", v.activated_at AS "activatedAt", v.config,
 e.metrics, e.evaluated_at AS "evaluatedAt"
 FROM ml_model_versions v LEFT JOIN LATERAL (SELECT metrics, evaluated_at FROM model_evaluations
 WHERE version_id = v.version_id AND split = 'test' ORDER BY id DESC LIMIT 1) e ON true`;

const fail = (status, message) => Object.assign(new Error(message), { status });
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'Unexpected server error' });
});

// train({ versionId, datasetId }) calls your internal Python training endpoint.
module.exports = function modelRoutes({ pool, auth, canManage = () => false, getInvestigatorId, audit, train }) {
  if (!pool || !auth?.length || !getInvestigatorId || !audit || !train) throw new Error('modelRoutes: missing option');
  const router = express.Router();
  router.use(auth, express.json());
  const manage = (req, res, next) => (canManage(req) ? next() : res.status(403).json({ error: 'Model management permission required' }));
  const q = async (sql, values) => (await pool.query(sql, values)).rows;
  const active = async () => (await q(`${VERSIONS} WHERE v.status = 'ACTIVE'`))[0];
  const latestDrift = async () => (await q(
    `SELECT results, checked_at AS "checkedAt", dataset_id AS "datasetId" FROM model_drift_results
     WHERE version_id = (SELECT version_id FROM ml_model_versions WHERE status='ACTIVE') ORDER BY id DESC LIMIT 1`))[0];
  const statistics = async () => (await q(
    `SELECT COALESCE(sum(low+medium+high) FILTER (WHERE status='COMPLETED'),0)::int AS total,
     COALESCE(sum(low),0)::int AS low, COALESCE(sum(medium),0)::int AS medium, COALESCE(sum(high),0)::int AS high,
     count(*) FILTER (WHERE status='FAILED')::int AS "failedRuns", avg(duration_ms)::int AS "averageMs",
     max(created_at) AS "lastRunAt" FROM model_monitoring_logs`))[0];

  router.get('/metrics', wrap(async (req, res) => {
    const v = await active();
    res.json({ version: v?.versionId ?? null, precision: v?.metrics?.precision ?? null,
      recall: v?.metrics?.recall ?? null, lastTrainedAt: v?.trainedAt ?? null });
  }));
  router.get('/overview', wrap(async (req, res) => {
    const d = await latestDrift();
    const order = ['DRIFT', 'MODERATE', 'STABLE', 'INSUFFICIENT_DATA'];
    res.json({ active: (await active()) ?? null, statistics: await statistics(), canManage: !!canManage(req),
      driftStatus: d ? order.find((s) => d.results.some((r) => r.status === s)) : null });
  }));
  router.get('/performance', wrap(async (req, res) => {
    const v = await active();
    res.json({ version: v?.versionId ?? null, split: 'test', metrics: v?.metrics ?? null, evaluatedAt: v?.evaluatedAt ?? null });
  }));
  router.get('/versions', wrap(async (req, res) => res.json({ versions: await q(`${VERSIONS} ORDER BY v.created_at DESC`) })));
  router.get('/versions/:versionId', wrap(async (req, res) => {
    const [version] = await q(`${VERSIONS} WHERE v.version_id = $1`, [req.params.versionId]);
    if (!version) throw fail(404, 'Model version not found');
    const evaluations = await q('SELECT split, metrics, evaluated_at AS "at" FROM model_evaluations WHERE version_id=$1 ORDER BY id', [req.params.versionId]);
    res.json({ ...version, evaluations });
  }));
  router.get('/drift', wrap(async (req, res) => res.json((await latestDrift()) ?? { results: [], checkedAt: null })));
  router.get('/prediction-statistics', wrap(async (req, res) => res.json(await statistics())));

  const transaction = async (fn) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const out = await fn(client);
      await client.query('COMMIT');
      return out;
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  };

  async function runJob(jobId, versionId, datasetId, by) {
    try {
      const r = await train({ versionId, datasetId });
      await transaction(async (c) => {
        await c.query(`UPDATE ml_model_versions SET status='READY', algorithm=$2, config=$3, baseline=$4, artifact_sha256=$5, trained_at=now() WHERE version_id=$1`,
          [versionId, r.algorithm, JSON.stringify(r.config), JSON.stringify(r.baseline), r.sha256]);
        for (const [split, m] of [['train', r.trainMetrics], ['test', r.testMetrics], ['active_on_test', r.activeMetrics]]) {
          if (m) await c.query('INSERT INTO model_evaluations (version_id,split,metrics) VALUES ($1,$2,$3)', [versionId, split, JSON.stringify(m)]);
        }
        await c.query(`UPDATE model_training_jobs SET status='COMPLETED', finished_at=now() WHERE id=$1`, [jobId]);
        await audit(c, { action: 'MODEL_TRAINING_COMPLETED', by, versionId });
      });
    } catch (error) {
      console.error('Training failed:', error);
      await transaction(async (c) => {
        await c.query(`UPDATE ml_model_versions SET status='FAILED' WHERE version_id=$1`, [versionId]);
        await c.query(`UPDATE model_training_jobs SET status='FAILED', error='Training failed. See server logs.', finished_at=now() WHERE id=$1`, [jobId]);
        await audit(c, { action: 'MODEL_TRAINING_FAILED', by, versionId });
      }).catch(console.error);
    }
  }

  router.post('/retraining', manage, wrap(async (req, res) => {
    const { datasetId } = req.body || {};
    if (typeof datasetId !== 'string' || !/^[\w-]{1,64}$/.test(datasetId)) throw fail(400, 'Valid datasetId required');
    const versionId = `m-${randomUUID().slice(0, 8)}`;
    const by = getInvestigatorId(req);
    const jobId = await transaction(async (c) => {
      await c.query(`INSERT INTO ml_model_versions (version_id,name,status,training_dataset_id) VALUES ($1,'DigiTrace mule model','TRAINING',$2)`, [versionId, datasetId]);
      const { rows } = await c.query(`INSERT INTO model_training_jobs (version_id,dataset_id,status,started_by) VALUES ($1,$2,'RUNNING',$3) RETURNING id`, [versionId, datasetId, by]);
      await audit(c, { action: 'MODEL_TRAINING_STARTED', by, versionId, datasetId });
      return rows[0].id;
    }).catch((e) => { throw e.code === '23505' ? fail(409, 'A training job is already running') : e; });
    runJob(jobId, versionId, datasetId, by);
    res.status(202).json({ jobId: Number(jobId), versionId, status: 'RUNNING' });
  }));
  router.get('/retraining/:jobId', wrap(async (req, res) => {
    if (!/^\d{1,15}$/.test(req.params.jobId)) throw fail(400, 'Invalid job id');
    const [job] = await q('SELECT id::int AS "jobId", version_id AS "versionId", status, error FROM model_training_jobs WHERE id=$1', [req.params.jobId]);
    if (!job) throw fail(404, 'Job not found');
    res.json(job);
  }));

  const change = (action) => wrap(async (req, res) => {
    const id = req.params.versionId;
    const by = getInvestigatorId(req);
    await transaction(async (c) => {
      await c.query(`SELECT pg_advisory_xact_lock(19)`);
      const { rows: [v] } = await c.query('SELECT status, approved_at, activated_at FROM ml_model_versions WHERE version_id=$1 FOR UPDATE', [id]);
      if (!v) throw fail(404, 'Model version not found');
      let previous = null;
      if (action === 'approve') {
        if (v.status !== 'READY') throw fail(409, 'Only an evaluated READY model can be approved');
        await c.query('UPDATE ml_model_versions SET approved_by=$2, approved_at=now() WHERE version_id=$1', [id, by]);
      } else {
        const allowed = action === 'activate'
          ? v.status === 'READY' && v.approved_at
          : v.status === 'INACTIVE' && v.activated_at;
        if (!allowed) throw fail(409, `This version cannot be used for ${action}`);
        const { rows } = await c.query(`UPDATE ml_model_versions SET status='INACTIVE' WHERE status='ACTIVE' RETURNING version_id`);
        previous = rows[0]?.version_id ?? null;
        await c.query(`UPDATE ml_model_versions SET status='ACTIVE', activated_at=now() WHERE version_id=$1`, [id]);
      }
      await c.query('INSERT INTO model_activation_history (version_id,previous_version_id,action,done_by) VALUES ($1,$2,$3,$4)', [id, previous, action, by]);
      await audit(c, { action: `MODEL_${action.toUpperCase()}`, by, versionId: id, deactivated: previous });
    });
    res.json({ versionId: id, action });
  });
  for (const action of ['approve', 'activate', 'rollback']) router.post(`/versions/:versionId/${action}`, manage, change(action));
  return router;
};
