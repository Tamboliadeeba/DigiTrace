INSERT INTO complaints (status) VALUES ('pending'),('pending'),('under_review'),('resolved'),('REJECTED');
INSERT INTO cases (status, created_at, complaint_id, investigator_id) VALUES
 ('open','2026-12-01 20:00+00',1,7),('closed','2026-12-02 10:00+00',1,7),('open','2026-12-03 10:00+00',NULL,8);
INSERT INTO case_history (case_id, action, created_at) VALUES (1,'CREATED','2026-12-01 20:00+00'),(2,'CLOSED','2026-12-04 10:00+00'),(3,'CREATED','2026-12-03 10:00+00');
INSERT INTO datasets (file_name, status, row_count, uploaded_by) VALUES ('a.csv','analysed',3,7),('b.csv','completed',2,8),('c.csv','failed',9,7),('d.csv','uploaded',4,7);
-- T1 appears in datasets 1 and 2 (counted once); dataset 3 failed (excluded).
INSERT INTO transactions (dataset_id, transaction_id, sender_account, receiver_account, amount, transaction_time) VALUES
 (1,'T1','A','B',100,'2026-11-30 20:00+00'),(1,'T2','B','C',200,'2026-12-01 10:00+00'),(1,NULL,'C','D',50,'2026-12-01 11:00+00'),
 (2,'T1','A','B',100,'2026-11-30 20:00+00'),(2,NULL,'C','D',50,'2026-12-01 11:00+00'),(3,'T9','X','Y',999,'2026-12-01 11:00+00');
-- A is re-assessed later (latest wins); dataset 3 excluded.
INSERT INTO account_risk_assessments (dataset_id, account_id, risk_score, risk_level, created_at) VALUES
 (1,'A',20,'LOW','2026-12-01'),(2,'A',80,'HIGH','2026-12-02'),(1,'B',50,'MEDIUM','2026-12-01'),(1,'C',10,'LOW','2026-12-01'),(3,'X',99,'HIGH','2026-12-03');
