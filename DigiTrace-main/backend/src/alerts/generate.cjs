const { buildAlerts } = require('./rules.cjs');

// Call after analysis results are saved. Safe to retry. Never touches analysis data.
// notify(client, alert) is optional: insert into your existing notifications table there.
async function generateAlerts(pool, run, notify, build = buildAlerts) {
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    let created = 0;
    for (const a of build(run)) {
      const { rows } = await client.query(
        `INSERT INTO alerts (alert_type,severity,title,description,dataset_id,account_id,transaction_id,risk_score,risk_level,source_reference,fingerprint)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (fingerprint) DO NOTHING RETURNING id, created_at`,
        [a.alertType, a.severity, a.title, a.description, a.datasetId, a.accountId, a.transactionId,
          a.riskScore, a.riskLevel, JSON.stringify(a.sourceReference), a.fingerprint]);
      if (!rows.length) continue;
      created++;
      await client.query(`INSERT INTO alert_history (alert_id,action,new_value) VALUES ($1,'CREATED','NEW')`, [rows[0].id]);
      if (notify) await notify(client, { ...a, id: rows[0].id, createdAt: rows[0].created_at });
    }
    await client.query('COMMIT');
    return { ok: true, created };
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    console.error(`Alert generation failed for ${run.datasetId}:`, error);
    return { ok: false, error: 'Alert generation failed' };
  } finally {
    client?.release();
  }
}
module.exports = { generateAlerts };
