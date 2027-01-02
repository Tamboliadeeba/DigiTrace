CREATE OR REPLACE VIEW latest_account_risk AS
SELECT r.* FROM account_risk_results r
JOIN (SELECT DISTINCT ON (dataset_id) id FROM analysis_jobs WHERE status = 'COMPLETED'
      ORDER BY dataset_id, completed_at DESC, id DESC) j ON j.id = r.analysis_job_id;

ALTER TABLE cases DROP COLUMN suspect_source;
