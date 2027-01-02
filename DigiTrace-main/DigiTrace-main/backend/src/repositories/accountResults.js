// Account results of the latest completed run, as the analysis service returned them.
// Includes accounts that were not scored. Read only.
export async function accountResults(db, datasetKey) {
  return (await db.query(
    `SELECT x.item->>'accountId' AS "accountId",
            r.risk_score AS "riskScore", r.risk_level AS "riskLevel",
            x.item->'reasons' AS reasons, x.item->'ruleFindings' AS "ruleFindings", x.item->'summary' AS summary,
            COALESCE((SELECT json_agg(json_build_object('ruleId', t.rule_id, 'explanation', t.explanation) ORDER BY t.rule_id)
              FROM rule_evaluation_results v JOIN triggered_rules t ON t.evaluation_id = v.id JOIN datasets d ON d.dataset_id = v.dataset_id
              WHERE d.id = a.dataset_id AND v.account_id = a.account_ref), '[]') AS "businessRules"
     FROM (SELECT id FROM analysis_jobs WHERE dataset_id = $1 AND status = 'COMPLETED'
           ORDER BY completed_at DESC, id DESC LIMIT 1) j
     JOIN analysis_results s ON s.analysis_job_id = j.id
     CROSS JOIN LATERAL jsonb_array_elements(s.accounts) AS x(item)
     JOIN accounts a ON a.dataset_id = $1 AND a.account_ref = x.item->>'accountId'
     LEFT JOIN latest_account_risk r ON r.account_id = a.id
     ORDER BY r.risk_score DESC NULLS LAST, a.account_ref`, [datasetKey])).rows;
}
