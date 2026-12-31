-- The six starting fraud rules.
INSERT INTO fraud_detection_rules (rule_id,name,description,category,rule_group,severity,explanation,params) VALUES
('BR001','Unusual transaction amount','Amount far above the account''s earlier median.','AMOUNT','amount','MEDIUM','A transaction is significantly higher than the account''s earlier pattern.','{"multiplier": 3, "minHistory": 5, "minAmount": 10000}'),
('BR002','High transaction frequency','Many transactions in a short window.','FREQUENCY','activity','MEDIUM','The account shows an unusually high number of transactions in a short period.','{"windowMinutes": 60, "minCount": 10, "factor": 3}'),
('BR003','Rapid fund distribution','Incoming funds quickly sent to several accounts.','DISTRIBUTION','flow','HIGH','Incoming funds were followed by transfers to multiple accounts within a short period.','{"windowMinutes": 30, "minDestinations": 3, "minShare": 0.7}'),
('BR004','Connected account loop','Account belongs to a group where money can flow back to its sender.','NETWORK','network','MEDIUM','The account is part of an interconnected group with circular money movement.','{"minAccounts": 3}'),
('BR005','Pass-through inflow and outflow','Repeated money in and out with similar totals.','INOUT','flow','MEDIUM','Outgoing totals closely match incoming totals, which may indicate pass-through activity.','{"minInflow": 50000, "minRatio": 0.9, "minEachSide": 2}'),
('BR006','Dormant account activity','Sudden activity after a long quiet period.','DORMANT','activity','HIGH','The account became active after a long quiet period.','{"dormantDays": 30, "windowHours": 24, "minCount": 3, "minAmount": 20000}')
ON CONFLICT (rule_id) DO NOTHING;
