# DigiTrace API Implementation Plan

Sources: API Contract Draft v1 ("Contract"), Features and Flow Charts ("Features"), and the repository
(`src/api/*`, `src/pages`, `BACKEND_NOTES.md`). Status: health, register and login are implemented and tested (Phase 02).

## 1. Compatibility decisions (applied in Phase 02)
- **Errors:** `{success:false, message, error:"text", code}`. `error` is text for the Contract and
  `src/api/client.js`. This replaces Phase 01's `error: {code}`.
- **Success:** business endpoints return the Contract's bare shapes. Only `/health` uses `{success,message,data}`.
- **Database:** Phase 03 added the full schema (migrations 002-007); see `DATABASE_SCHEMA.md`. No business endpoints yet.

Differences to add to the Contract:
- Password rule: 8-72 characters with a letter and a number. The frontend only checks for 8, so it shows the server's message.
- Login returns 429 after 10 failed attempts.
- Sending both `email` and `investigatorId` returns 400.

## 2. Contract v1 endpoints
Paths are under `/api` except the internal one. All except register and login need
`Authorization: Bearer <token>` (401 not logged in, 403 wrong role).

| Method and path | Who | Success | Other errors |
|---|---|---|---|
| POST /auth/register ✅ | Public, creates `user` only | 201 `{userId}` | 400, 409 |
| POST /auth/login ✅ | Public; `email` or `investigatorId`, plus `password` | 200 `{token, role, name}` | 400, 401 |
| POST /complaints ✅ | User | 201 `{complaintId, status}` | 400 |
| GET /complaints ✅ | User, own only | `{complaints:[{complaintId,title,amount,status}]}` | |
| GET /complaints/:complaintId ✅ | Owner or investigator | detail with `evidence` | 404 |
| POST /complaints/:complaintId/evidence ✅ | Owner; multipart `file`, PNG/JPG/PDF, 5 MB | 201 `{evidenceId,fileName}` | 400, 404, 413 |
| GET /investigator/complaints?status= ✅ | Investigator | `{complaints:[{complaintId,userName,amount,status}]}` | |
| PATCH /investigator/complaints/:complaintId ✅ | Investigator; `{status,remark}`; notifies user | `{complaintId,status}` | 400, 404 |
| POST /datasets ✅ | Investigator; multipart CSV | 201 `{datasetId,rows}` | 400 |
| POST /datasets/:datasetId/analyze ✅ | Investigator | 202 `{datasetId,status:"PROCESSING"}` | 404, 409 |
| GET /datasets/:datasetId ✅ | Investigator | `{datasetId,status,flaggedAccounts}` | 404 |
| GET /datasets/:datasetId/accounts?risk= | Investigator | `{accounts:[{accountId,riskScore,riskLevel}]}` | 404 |
| GET /datasets/:datasetId/accounts/:accountId | Investigator | adds `totalIn,totalOut,reasons` | 404 |
| GET /datasets/:datasetId/graph | Investigator | `{nodes:[{id,riskLevel}],edges:[{id,source,target,amount,timestamp}]}` | 404 |
| POST /cases | Investigator; `{complaintId,datasetId}` | 201 `{caseId,status}` | 404 |
| GET /cases/:caseId | Investigator | `{caseId,status,history:[{action,by,at}]}` | 404 |
| PATCH /cases/:caseId | Investigator; `{status,remark}` | `{caseId,status}` | 400, 404 |
| GET /cases/:caseId/report | Investigator | `application/pdf` | 404 |
| GET /dashboard | User or investigator | user `{totalComplaints,open,resolved}`; investigator `{openCases,newComplaints,highRiskAccounts}` | |
| GET /notifications | Logged in, own (polled every 10 s) | `{notifications:[{id,message,read}]}` | |
| PATCH /notifications/:id | Owner; `{read}` | `{id,read}` | 404 |
| GET /model/metrics ✅ | Investigator | `{version,precision,recall,lastTrainedAt}` | |
| POST /internal/analyze ✅ | Node → Python only | `{accounts:[{accountId,riskScore,riskLevel,reasons}]}` | 400, 500 |

Values: complaint `SUBMITTED, UNDER_REVIEW, RESOLVED, REJECTED`; case `OPEN, CLOSED`;
risk `LOW 0-39, MEDIUM 40-69, HIGH 70-100`; amounts in rupees; times ISO 8601.

## 3. Extra endpoints the frontend calls (not in the Contract)
| Method and path | Who (proposed) | Shape used by the frontend |
|---|---|---|
| GET /cases | Investigator | `{cases:[...]}` |
| GET /me, PATCH /me | Logged in, own | profile object without password |
| POST /me/password | Logged in, own | `{currentPassword,newPassword}` → `{changed:true}` |
| DELETE /complaints/:id/evidence/:evidenceId ✅ | Owner | `{deleted:true}` |
| POST /support | Logged in | `{subject,category,complaintId,message}` → `{ticketId}` |

A wrong current password must return 400, not 401: the client logs the user out on 401.

## 4. Extra fields
| Where | Fields |
|---|---|
| POST /complaints request | category, transactionDate, paymentMethod, bank, recipient |
| Complaint list and detail | category, createdAt, incidentDate (list), remark, userName (detail), evidence (list) |
| Evidence | size, uploadedAt, description (also an upload form field; the mock returns it) |
| Case | complaintId, datasetId, accountReference, fraudCategory, riskScore, transactionCount, assignedInvestigator, createdAt, history[].remark |
| Notification | title, createdAt, complaintId, severity (HIGH, MEDIUM, INFO) |
| Graph edge and CSV | optional type (UPI, IMPS, NEFT, RTGS) |
| Profile | name, email, mobile, dob, gender, city, state, country, joinedAt; investigator: investigatorId, department, designation, location |

## 5. Roles
| Role | Access |
|---|---|
| Public | register, login, health |
| user | own complaints, evidence, notifications, dashboard, profile, support |
| investigator | review queue, any complaint (read and status), datasets, cases, reports, model metrics, own notifications, dashboard, profile |

Investigator accounts are added directly in the database. Ownership must be checked on the server.

## 6. Node and Python
1. Node stores the CSV, returns `datasetId`, and on analyze returns 202 while the job runs.
2. Node sends `{datasetId, transactions:[{transaction_id,from_account,to_account,amount,timestamp}]}` to Python.
3. Python does behaviour features, ML scoring, business rules and network detection, then returns accounts.
4. Node saves results, sets `COMPLETED` or `FAILED`, raises alerts, and computes `totalIn`/`totalOut`.

Python must listen on a private address only. The Contract does not say how Node authenticates to it.

## 7. Other differences and gaps
- Features lists Tailwind CSS; the repository uses plain CSS (`src/styles/app.css`).
- Features lists Python ReportLab for reports; the Contract has no Node → Python report call.
- Features mentions model retraining; there is no endpoint for it.
- Features mentions audit history; the Contract only defines case history.
- There is no dataset list endpoint; the frontend remembers the dataset ID itself.
- The frontend requires 8+ character passwords; the Contract states no rule. Enforce it on the server.
- The mock uses history actions CASE_CREATED, CASE_CLOSED, CASE_REOPENED; the Contract shows only the first.
- The mock risk score is a simple connection rule, not a model. Do not copy it as the AI/ML scoring.
- Forgot password, two-factor login, sessions and notification preferences have no backend design.

## 8. Proposed phases
This is a proposal; replace it with your own 16-phase roadmap where they differ.

| Phase | Work |
|---|---|
| 01 | Foundation, health check (done) |
| 02 | Register, login, JWT, password hashing, role checks, login rate limit, account tables (done) |
| 03 | Remaining schema and migrations |
| 04 | User complaints |
| 05 | Evidence upload and delete |
| 06 | Investigator complaint review |
| 07 | Dataset upload and CSV validation |
| 09 | ML risk scoring |
| - | Notifications and dashboard (not yet scheduled) |
| 08 | Python service and analysis job |
| 10 | Behaviour features, ML scoring, business rules, explanations |
| 11 | Account results and network graph |
| 12 | Cases, case list and audit history |
| 13 | PDF reports |
| 14 | Profile, password change, support |
| 15 | Model metrics, monitoring, retraining |
| 16 | Security review, integration testing, deployment |

Extra endpoints and fields should be added to the Contract before their phase ("change this file first").

## 9. Complaint APIs (Phase 04, implemented and tested)

All need `Authorization: Bearer <token>`. Errors are `{success:false, message, error, code}`.

| Endpoint | Role | Success |
|---|---|---|
| POST /complaints | user | 201 `{complaintId,status:"SUBMITTED"}` |
| GET /complaints | user, own only | 200 `{complaints:[{complaintId,title,amount,status,category,incidentDate,createdAt,evidence:[{evidenceId,fileName}]}]}` newest first |
| GET /complaints/:complaintId | owner or investigator | 200, the list fields plus `description, transactionId, transactionDate, paymentMethod, bank, recipient, remark, userName, updatedAt`; evidence adds `size, uploadedAt, description` |

Request validation (POST):

| Field | Rule |
|---|---|
| title | required, up to 200 |
| description | required, up to 5000 |
| amount | required JSON number above 0, at most 2 decimals |
| incidentDate | required, YYYY-MM-DD, 1900 or later, not after today (India) |
| transactionDate | optional, same date rules |
| transactionId | optional, up to 100 |
| recipient | optional, up to 200 |
| category | optional: UPI Fraud, Unauthorized Transaction, Phishing, Fake Payment Request, Other |
| paymentMethod | optional: UPI, IMPS, NEFT, RTGS, Card, Other |
| bank | optional: State Bank of India, HDFC Bank, ICICI Bank, Axis Bank, Paytm, PhonePe, Google Pay, Other |

Other fields (owner, status, investigator) are ignored. Status codes: 400 invalid input, 401 not logged in, 403 wrong role, 404 missing or not yours, 413 body too large.

Differences from the Contract: the extra fields above; optional values are `null` when empty; errors carry extra `success`, `message` and `code`. No pagination, because the frontend does not use it. A `COMPLAINT_CREATED` audit entry is written; notifications are not created yet.

## 10. Evidence APIs (Phase 05, implemented and tested)

Role `user`, own complaint only.

| Endpoint | Request | Success | Errors |
|---|---|---|---|
| POST /complaints/:complaintId/evidence | multipart: `file`, optional `description` (up to 1000) | 201 `{evidenceId,fileName,fileType,size,uploadedAt,description}` | 400, 401, 403, 404, 413 |
| DELETE /complaints/:complaintId/evidence/:evidenceId | none | 200 `{deleted:true}` | 401, 403, 404, 409 |

Differences from the Contract: DELETE is not in it (the frontend uses it); 409 when evidence is locked; extra response fields; `fileType` also appears in complaint details.

No download endpoint: the frontend only lists evidence. Investigators can see file details but cannot open files yet; this is needed for investigator review.

## 11. Investigator review APIs (Phase 06, implemented, database tests not yet run)

Role `investigator`. Errors are `{success:false, message, error, code}`.

| Endpoint | Request | Success | Errors |
|---|---|---|---|
| GET /investigator/complaints | optional `status` query | 200 `{complaints:[{complaintId,userName,title,amount,status,category,incidentDate,remark,createdAt,updatedAt,evidence:[{evidenceId,fileName}]}]}` newest first | 400, 401, 403, 500 |
| PATCH /investigator/complaints/:complaintId | `{status, remark?}` | 200 `{complaintId,status,remark,updatedAt}` | 400, 401, 403, 404, 500 |

Details use the existing `GET /complaints/:complaintId`.

Request: `{"status":"UNDER_REVIEW","remark":"Checking transaction details."}`

Response: `{"complaintId":"CMP001","status":"UNDER_REVIEW","remark":"Checking transaction details.","updatedAt":"2026-12-31T10:00:00.000Z"}`

Rules:
- `remark` is optional, up to 2000 characters. Leaving it out keeps the saved one. The complaint owner can see it.
- A reviewed complaint cannot go back to SUBMITTED (400), because that would let the owner delete evidence again.
- A change writes a `COMPLAINT_REVIEWED` audit entry and a notification for the owner in one transaction. A repeated request writes nothing.
- The first investigator to act is stored as the assigned investigator.

Differences from the Contract: the extra response fields and the SUBMITTED rule above.

Not available yet: reading notifications (Phase 07) and opening evidence files.

## 12. Dataset APIs (Phase 07, implemented, database tests not yet run)

Role `investigator`. Any investigator can read any dataset.

| Endpoint | Request | Success | Errors |
|---|---|---|---|
| POST /datasets | multipart, one `file` | 201 `{datasetId,rows}` | 400, 401, 403, 413, 415, 500 |
| GET /datasets/:datasetId | none | 200 `{datasetId,status,rows,fileName,uploadedAt,uploadedBy,flaggedAccounts}` | 401, 403, 404, 500 |

Example response: `{"datasetId":"DS001","status":"UPLOADED","rows":3,"fileName":"data.csv","uploadedAt":"2026-12-31T10:00:00.000Z","uploadedBy":"INV001","flaggedAccounts":null}`

Example error: `{"success":false,"message":"Row 2: amount is missing","error":"Row 2: amount is missing","code":"INVALID_DATASET"}`

CSV rules:
- UTF-8, comma-separated, name ending `.csv`. Quoted values are supported.
- Required columns (any order, any letter case): `transaction_id, from_account, to_account, amount, timestamp`. Optional `type`: UPI, IMPS, NEFT, RTGS. Other columns are ignored.
- IDs: up to 100 characters, starting with a letter or number, then letters, numbers or `. _ @ : / -`. `transaction_id` is unique within the file.
- `amount`: above 0, up to 12 digits and 2 decimals, no commas or symbols.
- `timestamp`: ISO 8601 with a zone, such as `2026-12-20T10:30:00+05:30`.
- Empty rows between records are rejected; blank lines at the end are ignored.
- One bad row rejects the whole file. Up to 5 problems are reported.

Storage: `DATASET_STORAGE_PATH` (default `storage/datasets`), random file names, not served over HTTP. Size limit `MAX_DATASET_FILE_SIZE` (default 10 MB, at most 50 MB). The rows are also saved in `accounts` and `transactions`. No migration is needed.

Differences from the Contract: 413 and 415 errors; extra GET fields; status `UPLOADED` before analysis; `flaggedAccounts` is `null` until analysis exists.

## 13. Analysis (Phase 08)

| Endpoint | Success | Errors |
|---|---|---|
| POST /datasets/:datasetId/analyze (investigator) | 202 `{datasetId,status:"PROCESSING"}` | 401, 403, 404, 409 already processing, 503 not configured |

States: UPLOADED -> PROCESSING -> COMPLETED or FAILED. COMPLETED and FAILED datasets can be analysed again. GET /datasets/:datasetId adds `summary` when COMPLETED and `errorMessage` when FAILED. `flaggedAccounts` stays `null`.

The job runs inside the Node server. At startup, jobs still PROCESSING are marked FAILED, so run only one server instance.

**Interim contract change (add to Contract v1):** `riskScore` and `riskLevel` are `null` and `reasons` is empty until Phase 09. The response also carries `datasetId`, `analysisType`, `summary`, `activity` and `accounts[].summary`. See `python-service/README.md`.

Database: migration 008 adds `analysis_results`. Nothing is written to `account_risk_results`.

## 14. Risk scoring (Phase 09)

`GET /model/metrics` (investigator; 401, 403) returns `{version,precision,recall,lastTrainedAt,evaluationData}`. It shows the most recently trained model that has completed an analysis; all null before that.

`GET /datasets/:datasetId` now gives `flaggedAccounts` (score 40 or more) for a completed, scored run, otherwise null.

Additions to Contract v1: `evaluationData`; `/internal/analyze` also returns `model`, and per account `ruleFindings` and `features`; `riskScore` and `riskLevel` are null without a model or for accounts with one transaction.

Results are saved in `account_risk_results` and `risk_explanations` (rule findings have a `rule_code`). No migration. The `/datasets/:datasetId/accounts` endpoints are not built yet.

This replaces the interim rule in section 13. Details: `python-service/README.md`.
