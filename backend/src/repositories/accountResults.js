// Account results of the latest completed run, as the analysis service returned them.
// Includes accounts that were not scored. Read only.
export async function accountResults(db, datasetKey) {
  return (await db.query(
    `SELECT x.item->>'accountId' AS "accountId",
            r.risk_score AS "riskScore", r.risk_level AS "riskLevel",
            x.item->'reasons' AS reasons, x.item->'ruleFindings' AS "ruleFindings", x.item->'summary' AS summary
     FROM (SELECT id FROM analysis_jobs WHERE dataset_id = $1 AND status = 'COMPLETED'
           ORDER BY completed_at DESC, id DESC LIMIT 1) j
     JOIN analysis_results s ON s.analysis_job_id = j.id
     CROSS JOIN LATERAL jsonb_array_elements(s.accounts) AS x(item)
     JOIN accounts a ON a.dataset_id = $1 AND a.account_ref = x.item->>'accountId'
     LEFT JOIN latest_account_risk r ON r.account_id = a.id
     ORDER BY r.risk_score DESC NULLS LAST, a.account_ref`, [datasetKey])).rows;
}
