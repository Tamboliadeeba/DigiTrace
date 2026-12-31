const activeVersion = async (pool) => (await pool.query(
  `SELECT version_id AS "versionId", artifact_sha256 AS "sha256", baseline FROM ml_model_versions WHERE status = 'ACTIVE'`)).rows[0];

// Call once per analysis run. accounts = [] and errorType set when it failed.
async function recordRun(pool, { datasetId, versionId, accounts = [], durationMs, quality, drift, errorType }) {
  const count = (level) => accounts.filter((a) => a.riskLevel === level).length;
  await pool.query(
    `INSERT INTO model_monitoring_logs (dataset_id,version_id,status,low,medium,high,duration_ms,quality,error_type)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT (dataset_id,version_id) DO UPDATE SET status=EXCLUDED.status, low=EXCLUDED.low, medium=EXCLUDED.medium,
     high=EXCLUDED.high, duration_ms=EXCLUDED.duration_ms, quality=EXCLUDED.quality, error_type=EXCLUDED.error_type, created_at=now()`,
    [datasetId, versionId, errorType ? 'FAILED' : 'COMPLETED', count('LOW'), count('MEDIUM'), count('HIGH'),
      Math.round(durationMs), quality ? JSON.stringify(quality) : null, errorType || null]);
  if (drift?.length) {
    await pool.query('INSERT INTO model_drift_results (dataset_id,version_id,results) VALUES ($1,$2,$3)',
      [datasetId, versionId, JSON.stringify(drift)]);
  }
}

// Run at server start so an interrupted job does not block new ones.
const failStaleJobs = (pool) => pool.query(
  `WITH j AS (UPDATE model_training_jobs SET status='FAILED', error='Server restarted', finished_at=now()
   WHERE status='RUNNING' RETURNING version_id)
   UPDATE ml_model_versions SET status='FAILED' WHERE version_id IN (SELECT version_id FROM j)`);
module.exports = { activeVersion, recordRun, failStaleJobs };
