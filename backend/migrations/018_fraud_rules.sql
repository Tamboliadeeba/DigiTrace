BEGIN;
CREATE TABLE IF NOT EXISTS fraud_detection_rules (
  rule_id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL,
  rule_group TEXT NOT NULL, severity TEXT NOT NULL CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),
  explanation TEXT NOT NULL, params JSONB NOT NULL, enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS rule_evaluation_results (
  id BIGSERIAL PRIMARY KEY, dataset_id TEXT NOT NULL, account_id TEXT NOT NULL,
  ml_score NUMERIC, ml_level TEXT, combined_score NUMERIC, combined_level TEXT, highest_severity TEXT,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (dataset_id, account_id));
CREATE TABLE IF NOT EXISTS triggered_rules (
  evaluation_id BIGINT NOT NULL REFERENCES rule_evaluation_results(id) ON DELETE CASCADE,
  rule_id TEXT NOT NULL REFERENCES fraud_detection_rules(rule_id),
  severity TEXT NOT NULL, explanation TEXT NOT NULL, observed JSONB NOT NULL, transaction_ids JSONB NOT NULL,
  PRIMARY KEY (evaluation_id, rule_id));
CREATE TABLE IF NOT EXISTS rule_configuration_history (
  id BIGSERIAL PRIMARY KEY, rule_id TEXT NOT NULL REFERENCES fraud_detection_rules(rule_id),
  changed_by TEXT NOT NULL, previous JSONB NOT NULL, next JSONB NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS triggered_rules_rule_idx ON triggered_rules (rule_id);
INSERT INTO fraud_detection_rules (rule_id,name,description,category,rule_group,severity,explanation,params) VALUES
('BR001','Unusual transaction amount','Amount far above the account''s earlier median.','AMOUNT','amount','MEDIUM','A transaction is significantly higher than the account''s earlier pattern.','{"multiplier": 3, "minHistory": 5, "minAmount": 10000}'),
('BR002','High transaction frequency','Many transactions in a short window.','FREQUENCY','activity','MEDIUM','The account shows an unusually high number of transactions in a short period.','{"windowMinutes": 60, "minCount": 10, "factor": 3}'),
('BR003','Rapid fund distribution','Incoming funds quickly sent to several accounts.','DISTRIBUTION','flow','HIGH','Incoming funds were followed by transfers to multiple accounts within a short period.','{"windowMinutes": 30, "minDestinations": 3, "minShare": 0.7}'),
('BR004','Connected account loop','Account belongs to a group where money can flow back to its sender.','NETWORK','network','MEDIUM','The account is part of an interconnected group with circular money movement.','{"minAccounts": 3}'),
('BR005','Pass-through inflow and outflow','Repeated money in and out with similar totals.','INOUT','flow','MEDIUM','Outgoing totals closely match incoming totals, which may indicate pass-through activity.','{"minInflow": 50000, "minRatio": 0.9, "minEachSide": 2}'),
('BR006','Dormant account activity','Sudden activity after a long quiet period.','DORMANT','activity','HIGH','The account became active after a long quiet period.','{"dormantDays": 30, "windowHours": 24, "minCount": 3, "minAmount": 20000}')
ON CONFLICT (rule_id) DO NOTHING;
COMMIT;
