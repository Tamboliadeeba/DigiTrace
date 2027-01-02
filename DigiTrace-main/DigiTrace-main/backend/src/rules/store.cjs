const RULE = `rule_id AS "ruleId", name, description, category, rule_group AS "group", severity,
 explanation, params, enabled, updated_at AS "updatedAt"`;

const loadRules = async (db) => (await db.query(`SELECT ${RULE} FROM fraud_detection_rules ORDER BY rule_id`)).rows;

// Replaces this dataset's rule results in one transaction, so retries are safe.
async function saveRuleResults(pool, datasetId, accounts) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM rule_evaluation_results WHERE dataset_id = $1', [datasetId]);
    for (const a of accounts) {
      const r = a.ruleAssessment;
      if (!r) continue;
      const { rows } = await client.query(
        `INSERT INTO rule_evaluation_results (dataset_id,account_id,ml_score,ml_level,combined_score,combined_level,highest_severity)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [datasetId, a.accountId, a.riskScore, a.riskLevel, r.combinedScore, r.combinedLevel, r.highestSeverity]);
      for (const t of r.triggered) {
        await client.query('INSERT INTO triggered_rules VALUES ($1,$2,$3,$4,$5,$6)',
          [rows[0].id, t.ruleId, t.severity, t.explanation, JSON.stringify(t.observed), JSON.stringify(t.transactionIds)]);
      }
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
module.exports = { RULE, loadRules, saveRuleResults };
