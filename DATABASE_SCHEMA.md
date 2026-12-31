# DigiTrace database schema

Created by the files in `src/database/migrations`. Column tables below were generated from a migrated PostgreSQL database.

## Diagram

```mermaid
erDiagram
  users ||--o{ user_profiles : has
  investigators ||--o{ investigator_profiles : has
  users ||--o{ user_settings : has
  investigators ||--o{ investigator_settings : has
  users ||--o{ notification_preferences : has
  investigators ||--o{ notification_preferences : has
  users ||--o{ complaints : has
  investigators ||--o{ complaints : has
  complaints ||--o{ evidence : has
  investigators ||--o{ datasets : has
  datasets ||--o{ accounts : has
  datasets ||--o{ transactions : has
  accounts ||--o{ transactions : has
  datasets ||--o{ model_versions : has
  datasets ||--o{ model_metrics : has
  model_versions ||--o{ model_metrics : has
  investigators ||--o{ analysis_jobs : has
  datasets ||--o{ analysis_jobs : has
  model_versions ||--o{ analysis_jobs : has
  accounts ||--o{ account_risk_results : has
  analysis_jobs ||--o{ account_risk_results : has
  account_risk_results ||--o{ risk_explanations : has
  analysis_jobs ||--o{ suspicious_networks : has
  accounts ||--o{ network_members : has
  suspicious_networks ||--o{ network_members : has
  investigators ||--o{ cases : has
  complaints ||--o{ cases : has
  datasets ||--o{ cases : has
  accounts ||--o{ cases : has
  investigators ||--o{ case_history : has
  cases ||--o{ case_history : has
  users ||--o{ notifications : has
  investigators ||--o{ notifications : has
  complaints ||--o{ notifications : has
  cases ||--o{ notifications : has
  users ||--o{ support_requests : has
  investigators ||--o{ support_requests : has
  complaints ||--o{ support_requests : has
  users ||--o{ audit_logs : has
  investigators ||--o{ audit_logs : has
```

## users

User accounts.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| user_id | text | no | Public ID shown to clients |
| name | character varying(100) | yes | Name |
| email | character varying(254) | yes | Email address |
| password_hash | text | yes | bcrypt hash |
| created_at | timestamp with time zone | yes | Created time |
| updated_at | timestamp with time zone | yes | Last change |
| status | text | yes | Current state |

Constraints and indexes:

- `CHECK (((email)::text = lower((email)::text)))`
- `CHECK ((status = ANY (ARRAY['ACTIVE'::text, 'DISABLED'::text])))`
- `PRIMARY KEY (id)`
- `UNIQUE (email)`
- `UNIQUE (user_id)`

## investigators

Investigator accounts.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| investigator_id | character varying(32) | yes | Login ID |
| name | character varying(100) | yes | Name |
| password_hash | text | yes | bcrypt hash |
| created_at | timestamp with time zone | yes | Created time |
| updated_at | timestamp with time zone | yes | Last change |
| status | text | yes | Current state |

Constraints and indexes:

- `CHECK (((investigator_id)::text = upper((investigator_id)::text)))`
- `CHECK ((status = ANY (ARRAY['ACTIVE'::text, 'DISABLED'::text])))`
- `PRIMARY KEY (id)`
- `UNIQUE (investigator_id)`

## user_profiles

User contact details (name and email stay in users).

| Column | Type | Required | Purpose |
|---|---|---|---|
| user_id | bigint | yes | Owning user |
| mobile | character varying(20) | no | Phone number |
| dob | date | no | Date of birth |
| gender | character varying(30) | no | Gender |
| city | character varying(100) | no | City |
| state | character varying(100) | no | State |
| country | character varying(100) | no | Country |
| updated_at | timestamp with time zone | yes | Last change |

Constraints and indexes:

- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`
- `PRIMARY KEY (user_id)`

## investigator_profiles

Investigator work details.

| Column | Type | Required | Purpose |
|---|---|---|---|
| investigator_id | bigint | yes | Investigator |
| email | character varying(254) | no | Email address |
| mobile | character varying(20) | no | Phone number |
| department | character varying(100) | no | Department |
| designation | character varying(100) | no | Job title |
| location | character varying(100) | no | Office location |
| updated_at | timestamp with time zone | yes | Last change |

Constraints and indexes:

- `CHECK (((email)::text = lower((email)::text)))`
- `FOREIGN KEY (investigator_id) REFERENCES investigators(id) ON DELETE CASCADE`
- `PRIMARY KEY (investigator_id)`
- `UNIQUE (email)`

## user_settings

User display preferences.

| Column | Type | Required | Purpose |
|---|---|---|---|
| user_id | bigint | yes | Owning user |
| time_zone | text | yes | Time zone |
| date_format | text | yes | Date format |
| language | text | yes | Language |
| updated_at | timestamp with time zone | yes | Last change |

Constraints and indexes:

- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`
- `PRIMARY KEY (user_id)`

## investigator_settings

Investigator display preferences.

| Column | Type | Required | Purpose |
|---|---|---|---|
| investigator_id | bigint | yes | Investigator |
| time_zone | text | yes | Time zone |
| date_format | text | yes | Date format |
| language | text | yes | Language |
| updated_at | timestamp with time zone | yes | Last change |

Constraints and indexes:

- `FOREIGN KEY (investigator_id) REFERENCES investigators(id) ON DELETE CASCADE`
- `PRIMARY KEY (investigator_id)`

## notification_preferences

One on/off switch per owner and category.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| user_id | bigint | no | Owning user |
| investigator_id | bigint | no | Investigator |
| category | text | yes | Category |
| enabled | boolean | yes | Switch on or off |
| updated_at | timestamp with time zone | yes | Last change |

Constraints and indexes:

- `CHECK ((category = ANY (ARRAY['highRisk'::text, 'suspicious'::text, 'assignments'::text, 'updates'::text, 'reports'::text, 'system'::text])))`
- `CHECK ((num_nonnulls(user_id, investigator_id) = 1))`
- `FOREIGN KEY (investigator_id) REFERENCES investigators(id) ON DELETE CASCADE`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `UNIQUE (investigator_id, category)`
- `UNIQUE (user_id, category)`

## complaints

Fraud complaints.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| complaint_id | text | no | Public ID shown to clients |
| user_id | bigint | yes | Owning user |
| title | character varying(200) | yes | Short title |
| description | text | yes | Description |
| category | character varying(100) | no | Category |
| amount | numeric(14,2) | yes | Amount in INR |
| transaction_id | character varying(100) | no | Transaction reference entered by the user |
| incident_date | date | yes | When the fraud happened |
| transaction_date | date | no | When the money was sent |
| payment_method | character varying(50) | no | Payment method |
| bank_name | character varying(100) | no | Bank |
| recipient | character varying(200) | no | Recipient UPI ID or account |
| status | text | yes | Current state |
| remark | text | no | Investigator note |
| assigned_investigator_id | bigint | no | Investigator in charge |
| created_at | timestamp with time zone | yes | Created time |
| updated_at | timestamp with time zone | yes | Last change |

Constraints and indexes:

- `CHECK ((amount > (0)::numeric))`
- `CHECK ((btrim(description) <> ''::text))`
- `CHECK ((status = ANY (ARRAY['SUBMITTED'::text, 'UNDER_REVIEW'::text, 'RESOLVED'::text, 'REJECTED'::text])))`
- `CHECK ((btrim((title)::text) <> ''::text))`
- `FOREIGN KEY (assigned_investigator_id) REFERENCES investigators(id) ON DELETE RESTRICT`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (complaint_id)`
- `UNIQUE (id, user_id)`
- `CREATE INDEX complaints_user_idx ON complaints USING btree (user_id, created_at DESC)`
- `CREATE INDEX complaints_status_idx ON complaints USING btree (status, created_at DESC)`
- `CREATE INDEX complaints_assigned_idx ON complaints USING btree (assigned_investigator_id)`

## evidence

Metadata of uploaded evidence; files are stored outside the database.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| evidence_id | text | no | Public ID shown to clients |
| complaint_id | bigint | yes | Complaint |
| uploaded_by | bigint | yes | Who uploaded it |
| original_name | character varying(255) | yes | File name as uploaded |
| storage_key | text | yes | Where the file is stored |
| mime_type | text | yes | File type |
| size_bytes | integer | yes | File size |
| description | text | no | Description |
| uploaded_at | timestamp with time zone | yes | Upload time |
| deleted_at | timestamp with time zone | no | Set when the user removes the file |

Constraints and indexes:

- `CHECK ((mime_type = ANY (ARRAY['image/png'::text, 'image/jpeg'::text, 'application/pdf'::text])))`
- `CHECK (((size_bytes >= 1) AND (size_bytes <= 5242880)))`
- `FOREIGN KEY (complaint_id, uploaded_by) REFERENCES complaints(id, user_id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (evidence_id)`
- `UNIQUE (storage_key)`
- `CREATE INDEX evidence_complaint_idx ON evidence USING btree (complaint_id)`

## datasets

Uploaded transaction files.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| dataset_id | text | no | Public ID shown to clients |
| name | character varying(200) | yes | Name |
| original_filename | character varying(255) | yes | File name as uploaded |
| storage_key | text | yes | Where the file is stored |
| uploaded_by | bigint | yes | Who uploaded it |
| row_count | integer | yes | Number of rows |
| status | text | yes | Current state |
| uploaded_at | timestamp with time zone | yes | Upload time |
| processing_started_at | timestamp with time zone | no | Processing start |
| processing_completed_at | timestamp with time zone | no | Processing end |
| error_message | text | no | Failure reason |
| updated_at | timestamp with time zone | yes | Last change |

Constraints and indexes:

- `CHECK ((row_count >= 0))`
- `CHECK ((status = ANY (ARRAY['UPLOADED'::text, 'PROCESSING'::text, 'COMPLETED'::text, 'FAILED'::text])))`
- `FOREIGN KEY (uploaded_by) REFERENCES investigators(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (dataset_id)`
- `UNIQUE (storage_key)`
- `CREATE INDEX datasets_uploader_idx ON datasets USING btree (uploaded_by, uploaded_at DESC)`

## accounts

Account references seen in a dataset.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| dataset_id | bigint | yes | Dataset |
| account_ref | character varying(100) | yes | Account identifier from the CSV |
| first_seen_at | timestamp with time zone | no | Earliest transaction |
| last_seen_at | timestamp with time zone | no | Latest transaction |
| created_at | timestamp with time zone | yes | Created time |

Constraints and indexes:

- `CHECK ((btrim((account_ref)::text) <> ''::text))`
- `CHECK ((last_seen_at >= first_seen_at))`
- `FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (dataset_id, account_ref)`
- `UNIQUE (dataset_id, id)`
- `CREATE INDEX accounts_ref_idx ON accounts USING btree (account_ref)`

## transactions

Transaction rows from a dataset.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| dataset_id | bigint | yes | Dataset |
| transaction_ref | character varying(100) | yes | transaction_id from the CSV |
| from_account_id | bigint | yes | Sender |
| to_account_id | bigint | yes | Receiver |
| amount | numeric(14,2) | yes | Amount in INR |
| occurred_at | timestamp with time zone | yes | Transaction time |
| payment_type | text | no | UPI, IMPS, NEFT or RTGS |

Constraints and indexes:

- `CHECK ((amount > (0)::numeric))`
- `CHECK ((payment_type = ANY (ARRAY['UPI'::text, 'IMPS'::text, 'NEFT'::text, 'RTGS'::text])))`
- `CHECK ((btrim((transaction_ref)::text) <> ''::text))`
- `FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE RESTRICT`
- `FOREIGN KEY (dataset_id, from_account_id) REFERENCES accounts(dataset_id, id) ON DELETE RESTRICT`
- `FOREIGN KEY (dataset_id, to_account_id) REFERENCES accounts(dataset_id, id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (dataset_id, transaction_ref)`
- `CREATE INDEX transactions_ref_idx ON transactions USING btree (transaction_ref)`
- `CREATE INDEX transactions_from_idx ON transactions USING btree (dataset_id, from_account_id, occurred_at)`
- `CREATE INDEX transactions_to_idx ON transactions USING btree (dataset_id, to_account_id, occurred_at)`

## model_versions

Detection model versions.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| version | character varying(50) | yes | Version label |
| description | text | no | Description |
| trained_at | timestamp with time zone | no | Training time; empty if untrained |
| training_dataset_id | bigint | no | Training data |
| created_at | timestamp with time zone | yes | Created time |

Constraints and indexes:

- `FOREIGN KEY (training_dataset_id) REFERENCES datasets(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (version)`

## model_metrics

Measured model performance.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| model_version_id | bigint | yes | Model used |
| precision | numeric(5,4) | no | 0 to 1; empty if not measured |
| recall | numeric(5,4) | no | 0 to 1; empty if not measured |
| extra_metrics | jsonb | yes | Other metrics |
| evaluation_dataset_id | bigint | no | Evaluation data |
| evaluated_at | timestamp with time zone | no | Evaluation time |
| created_at | timestamp with time zone | yes | Created time |

Constraints and indexes:

- `CHECK (((evaluated_at IS NOT NULL) OR (("precision" IS NULL) AND (recall IS NULL))))`
- `CHECK ((("precision" >= (0)::numeric) AND ("precision" <= (1)::numeric)))`
- `CHECK (((recall >= (0)::numeric) AND (recall <= (1)::numeric)))`
- `FOREIGN KEY (evaluation_dataset_id) REFERENCES datasets(id) ON DELETE RESTRICT`
- `FOREIGN KEY (model_version_id) REFERENCES model_versions(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `CREATE INDEX model_metrics_version_idx ON model_metrics USING btree (model_version_id, evaluated_at DESC)`

## analysis_jobs

Dataset analysis runs.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| dataset_id | bigint | yes | Dataset |
| requested_by | bigint | yes | Investigator who started it |
| model_version_id | bigint | no | Model used |
| status | text | yes | Current state |
| started_at | timestamp with time zone | yes | Start time |
| completed_at | timestamp with time zone | no | End time |
| error_message | text | no | Failure reason |

Constraints and indexes:

- `CHECK (((status = 'PROCESSING'::text) = (completed_at IS NULL)))`
- `CHECK ((status = ANY (ARRAY['PROCESSING'::text, 'COMPLETED'::text, 'FAILED'::text])))`
- `FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE RESTRICT`
- `FOREIGN KEY (model_version_id) REFERENCES model_versions(id) ON DELETE RESTRICT`
- `FOREIGN KEY (requested_by) REFERENCES investigators(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (id, dataset_id)`
- `CREATE UNIQUE INDEX analysis_jobs_one_running ON analysis_jobs USING btree (dataset_id) WHERE (status = 'PROCESSING'::text)`
- `CREATE INDEX analysis_jobs_dataset_idx ON analysis_jobs USING btree (dataset_id, started_at DESC)`

## account_risk_results

Risk score per account per run.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| analysis_job_id | bigint | yes | Analysis run |
| dataset_id | bigint | yes | Dataset |
| account_id | bigint | yes | Account |
| risk_score | smallint | yes | 0 to 100 |
| risk_level | text | no | Derived from the score |
| total_in | numeric(18,2) | yes | Money received (INR) |
| total_out | numeric(18,2) | yes | Money sent (INR) |
| incoming_count | integer | yes | Transactions received |
| outgoing_count | integer | yes | Transactions sent |
| analyzed_at | timestamp with time zone | yes | Analysis time |

Constraints and indexes:

- `CHECK ((incoming_count >= 0))`
- `CHECK ((outgoing_count >= 0))`
- `CHECK (((risk_score >= 0) AND (risk_score <= 100)))`
- `CHECK ((total_in >= (0)::numeric))`
- `CHECK ((total_out >= (0)::numeric))`
- `FOREIGN KEY (analysis_job_id, dataset_id) REFERENCES analysis_jobs(id, dataset_id) ON DELETE RESTRICT`
- `FOREIGN KEY (dataset_id, account_id) REFERENCES accounts(dataset_id, id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (analysis_job_id, account_id)`
- `CREATE INDEX risk_results_level_idx ON account_risk_results USING btree (dataset_id, risk_level, risk_score DESC)`

## risk_explanations

Why an account was flagged.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| risk_result_id | bigint | yes | Risk result explained |
| explanation | text | yes | Reason text |
| rule_code | character varying(80) | no | Rule that fired |
| created_at | timestamp with time zone | yes | Created time |

Constraints and indexes:

- `CHECK ((btrim(explanation) <> ''::text))`
- `FOREIGN KEY (risk_result_id) REFERENCES account_risk_results(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `CREATE INDEX risk_explanations_result_idx ON risk_explanations USING btree (risk_result_id)`

## suspicious_networks

Connected groups found by a run.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| analysis_job_id | bigint | yes | Analysis run |
| dataset_id | bigint | yes | Dataset |
| label | character varying(100) | yes | Group name |
| summary | text | no | Group description |
| created_at | timestamp with time zone | yes | Created time |

Constraints and indexes:

- `FOREIGN KEY (analysis_job_id, dataset_id) REFERENCES analysis_jobs(id, dataset_id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (id, dataset_id)`
- `CREATE INDEX networks_job_idx ON suspicious_networks USING btree (analysis_job_id)`

## network_members

Accounts in each group.

| Column | Type | Required | Purpose |
|---|---|---|---|
| network_id | bigint | yes | Group |
| dataset_id | bigint | yes | Dataset |
| account_id | bigint | yes | Account |
| role | character varying(50) | no | Role of the account in the group |

Constraints and indexes:

- `FOREIGN KEY (dataset_id, account_id) REFERENCES accounts(dataset_id, id) ON DELETE RESTRICT`
- `FOREIGN KEY (network_id, dataset_id) REFERENCES suspicious_networks(id, dataset_id) ON DELETE RESTRICT`
- `PRIMARY KEY (network_id, account_id)`
- `CREATE INDEX network_members_account_idx ON network_members USING btree (dataset_id, account_id)`

## cases

Investigation cases.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| case_id | text | no | Public ID shown to clients |
| complaint_id | bigint | yes | Complaint |
| dataset_id | bigint | no | Dataset |
| assigned_investigator_id | bigint | yes | Investigator in charge |
| account_id | bigint | no | Account |
| fraud_category | character varying(100) | no | Kind of fraud |
| status | text | yes | Current state |
| created_at | timestamp with time zone | yes | Created time |
| updated_at | timestamp with time zone | yes | Last change |
| closed_at | timestamp with time zone | no | Closing time |

Constraints and indexes:

- `CHECK (((status = 'CLOSED'::text) = (closed_at IS NOT NULL)))`
- `CHECK (((account_id IS NULL) OR (dataset_id IS NOT NULL)))`
- `CHECK ((status = ANY (ARRAY['OPEN'::text, 'CLOSED'::text])))`
- `FOREIGN KEY (assigned_investigator_id) REFERENCES investigators(id) ON DELETE RESTRICT`
- `FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE RESTRICT`
- `FOREIGN KEY (dataset_id, account_id) REFERENCES accounts(dataset_id, id) ON DELETE RESTRICT`
- `FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (case_id)`
- `CREATE UNIQUE INDEX cases_one_open_per_complaint ON cases USING btree (complaint_id) WHERE (status = 'OPEN'::text)`
- `CREATE INDEX cases_complaint_idx ON cases USING btree (complaint_id)`
- `CREATE INDEX cases_dataset_idx ON cases USING btree (dataset_id)`
- `CREATE INDEX cases_assigned_idx ON cases USING btree (assigned_investigator_id, status)`
- `CREATE INDEX cases_status_idx ON cases USING btree (status, created_at DESC)`

## case_history

Append-only case audit trail.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| case_id | bigint | yes | Case |
| action | text | yes | Action identifier |
| investigator_id | bigint | yes | Investigator |
| remark | text | no | Investigator note |
| created_at | timestamp with time zone | yes | Created time |

Constraints and indexes:

- `CHECK ((action = ANY (ARRAY['CASE_CREATED'::text, 'CASE_UPDATED'::text, 'CASE_CLOSED'::text, 'CASE_REOPENED'::text, 'INVESTIGATION_STARTED'::text, 'REPORT_GENERATED'::text])))`
- `FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE RESTRICT`
- `FOREIGN KEY (investigator_id) REFERENCES investigators(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `CREATE INDEX case_history_case_idx ON case_history USING btree (case_id, created_at, id)`

## notifications

Alerts for one user or investigator.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| notification_id | text | no | Public ID shown to clients |
| user_id | bigint | no | Owning user |
| investigator_id | bigint | no | Investigator |
| title | character varying(200) | no | Short title |
| message | text | yes | Message text |
| type | character varying(50) | yes | Kind of notification |
| severity | text | yes | HIGH, MEDIUM or INFO |
| is_read | boolean | yes | Read flag |
| complaint_id | bigint | no | Complaint |
| case_id | bigint | no | Case |
| created_at | timestamp with time zone | yes | Created time |
| read_at | timestamp with time zone | no | Read time |

Constraints and indexes:

- `CHECK ((num_nonnulls(user_id, investigator_id) = 1))`
- `CHECK ((is_read = (read_at IS NOT NULL)))`
- `CHECK (((case_id IS NULL) OR (investigator_id IS NOT NULL)))`
- `CHECK ((severity = ANY (ARRAY['HIGH'::text, 'MEDIUM'::text, 'INFO'::text])))`
- `FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE RESTRICT`
- `FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE RESTRICT`
- `FOREIGN KEY (complaint_id, user_id) REFERENCES complaints(id, user_id) ON DELETE RESTRICT`
- `FOREIGN KEY (investigator_id) REFERENCES investigators(id) ON DELETE RESTRICT`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (notification_id)`
- `CREATE INDEX notifications_user_idx ON notifications USING btree (user_id, created_at DESC)`
- `CREATE INDEX notifications_investigator_idx ON notifications USING btree (investigator_id, created_at DESC)`

## support_requests

Help requests.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| ticket_id | text | no | Public ID shown to clients |
| user_id | bigint | no | Owning user |
| investigator_id | bigint | no | Investigator |
| subject | character varying(200) | yes | Subject |
| category | text | no | Category |
| complaint_id | bigint | no | Complaint |
| message | text | yes | Message text |
| status | text | yes | Current state |
| created_at | timestamp with time zone | yes | Created time |
| updated_at | timestamp with time zone | yes | Last change |

Constraints and indexes:

- `CHECK ((category = ANY (ARRAY['Complaint'::text, 'Evidence'::text, 'Account'::text, 'Other'::text])))`
- `CHECK ((num_nonnulls(user_id, investigator_id) = 1))`
- `CHECK ((btrim(message) <> ''::text))`
- `CHECK ((status = ANY (ARRAY['OPEN'::text, 'IN_PROGRESS'::text, 'CLOSED'::text])))`
- `CHECK ((btrim((subject)::text) <> ''::text))`
- `FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE RESTRICT`
- `FOREIGN KEY (complaint_id, user_id) REFERENCES complaints(id, user_id) ON DELETE RESTRICT`
- `FOREIGN KEY (investigator_id) REFERENCES investigators(id) ON DELETE RESTRICT`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (ticket_id)`
- `CREATE INDEX support_user_idx ON support_requests USING btree (user_id, created_at DESC)`
- `CREATE INDEX support_investigator_idx ON support_requests USING btree (investigator_id, created_at DESC)`

## audit_logs

Append-only record of sensitive actions.

| Column | Type | Required | Purpose |
|---|---|---|---|
| id | bigint | yes | Internal key |
| actor_user_id | bigint | no | User who acted |
| actor_investigator_id | bigint | no | Investigator who acted |
| action | character varying(80) | yes | Action identifier |
| entity_type | character varying(50) | yes | Kind of record affected |
| entity_id | character varying(50) | no | Which record |
| details | jsonb | yes | Extra context |
| created_at | timestamp with time zone | yes | Created time |

Constraints and indexes:

- `CHECK ((num_nonnulls(actor_user_id, actor_investigator_id) <= 1))`
- `FOREIGN KEY (actor_investigator_id) REFERENCES investigators(id) ON DELETE RESTRICT`
- `FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `CREATE INDEX audit_entity_idx ON audit_logs USING btree (entity_type, entity_id, created_at DESC)`
- `CREATE INDEX audit_created_idx ON audit_logs USING btree (created_at DESC)`

## Views

- `account_relationships`: one row per dataset, sender and receiver with count, total and first/last time. Graph edges come from `transactions`; nodes from `accounts` plus `latest_account_risk`.
- `latest_account_risk`: results of each dataset's most recent completed job.

## Status values

| Field | Values |
|---|---|
| Complaint status | SUBMITTED, UNDER_REVIEW, RESOLVED, REJECTED |
| Case status | OPEN, CLOSED |
| Dataset status | UPLOADED, PROCESSING, COMPLETED, FAILED |
| Analysis job status | PROCESSING, COMPLETED, FAILED |
| Risk level | LOW 0-39, MEDIUM 40-69, HIGH 70-100 |
| Support status | OPEN, IN_PROGRESS, CLOSED |
| Account status | ACTIVE, DISABLED |

## Deletion and retention

- Investigation records use `ON DELETE RESTRICT`. Only an account's profile, settings and preferences cascade.
- `case_history` and `audit_logs` reject UPDATE and DELETE. This does not stop TRUNCATE or a database owner; give the app a limited database role in production.
- A user can delete evidence only while the complaint is SUBMITTED and has no case. The file is removed and the row is kept with `deleted_at`, plus an audit entry.
- No retention period is documented, so nothing is deleted automatically.

## Decisions and limits

- `transaction_ref` is unique per dataset, not globally. A CSV that repeats an ID must be rejected in Phase 07.
- Accounts are per dataset, so the same reference in two files is two rows.
- One OPEN case per complaint.
- `risk_level` is calculated by the database; insert only the score.
- `status = DISABLED` is stored but login does not check it yet.
- `assigned_investigator_id` on a complaint and `investigator_profiles.email` are optional.
- Report history in the Reports page stays in the browser; only REPORT_GENERATED is recorded in `case_history`.
- Keeping `datasets.status` and `analysis_jobs.status` in step, writing case history and writing audit logs are the job of later APIs, inside one transaction.
- Settings and notification preferences have no API yet; the frontend keeps them in the browser.
- The API contract lists no endpoint for support, profiles or the case list; the frontend uses them (see `API_IMPLEMENTATION_PLAN.md`).

## analysis_results

Preliminary summaries of one analysis run (migration 008).

| Column | Type | Required | Purpose |
|---|---|---|---|
| analysis_job_id | bigint | yes | Primary key, references analysis_jobs |
| summary | jsonb | yes | Dataset totals |
| activity | jsonb | yes | Transactions by day and hour |
| accounts | jsonb | yes | Per-account summaries |
| created_at | timestamp with time zone | yes | Saved time |
