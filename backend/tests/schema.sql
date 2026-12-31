CREATE TABLE complaints (id serial primary key, status text);
CREATE TABLE cases (id serial primary key, status text, created_at timestamptz default now(), complaint_id int, investigator_id int);
CREATE TABLE case_history (id serial primary key, case_id int, action text, created_at timestamptz default now());
CREATE TABLE datasets (id serial primary key, file_name text, status text, row_count int, uploaded_at timestamptz default now(), analysed_at timestamptz, uploaded_by int);
CREATE TABLE transactions (id serial primary key, dataset_id int, transaction_id text, sender_account text, receiver_account text, amount numeric(14,2), transaction_time timestamptz);
CREATE TABLE account_risk_assessments (id serial primary key, dataset_id int, account_id text, risk_score numeric, risk_level text, created_at timestamptz);
