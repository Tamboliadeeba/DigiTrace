ALTER TABLE cases ADD COLUMN suspect_source TEXT CHECK (suspect_source IN ('COMPLAINT_TRANSACTION', 'MANUAL'));
-- The score shown everywhere is the model score plus the fraud rules.
-- A rule result is used only if it was made from the same model score.
CREATE OR REPLACE VIEW latest_account_risk AS
SELECT r.id, r.analysis_job_id, r.dataset_id, r.account_id,
       COALESCE(e.combined_score::smallint, r.risk_score) AS risk_score,
       COALESCE(e.combined_level, r.risk_level) AS risk_level,
       r.total_in, r.total_out, r.incoming_count, r.outgoing_count, r.analyzed_at
FROM account_risk_results r
JOIN (SELECT DISTINCT ON (dataset_id) id FROM analysis_jobs WHERE status = 'COMPLETED'
      ORDER BY dataset_id, completed_at DESC, id DESC) j ON j.id = r.analysis_job_id
JOIN datasets d ON d.id = r.dataset_id
JOIN accounts a ON a.id = r.account_id
LEFT JOIN rule_evaluation_results e
  ON e.dataset_id = d.dataset_id AND e.account_id = a.account_ref AND e.ml_score = r.risk_score;
