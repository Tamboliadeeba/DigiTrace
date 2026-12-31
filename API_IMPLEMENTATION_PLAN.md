# DigiTrace API Implementation Plan

Sources: API Contract Draft v1 ("Contract"), Features and Flow Charts ("Features"), and the repository
(`src/api/*`, `src/pages`, `BACKEND_NOTES.md`). Status: only `GET /api/health` is built.

## 1. Decisions needed before Phase 02

**D1. Error format (breaks the UI if ignored).** The Contract says `{ "error": "text" }`. The Phase 01
convention is `{ "success": false, "message": "text", "error": { "code": "X" } }`.
`src/api/client.js` does `data?.error` and expects a string, so the new format would show `[object Object]`.
Recommendation: for business endpoints send `{ "error": "text", "code": "X" }`, which fits the Contract.

**D2. Success format.** The Contract returns bare objects (`{ token, role, name }`). The Phase 01
convention nests them in `data`. The client returns the whole JSON body, so wrapping breaks every page.
Recommendation: use Contract shapes for business endpoints and keep the wrapper for `/health` only.

**D3. Phase order.** JWT login is planned for Phase 02 but PostgreSQL for Phase 03. Registration and login
need stored users. Recommendation: move database setup and the users table before authentication.

The current health, 404 and error handlers follow the Phase 01 convention. No frontend file was changed.

## 2. Contract v1 endpoints
Paths are under `/api` except the internal one. All except register and login need
`Authorization: Bearer <token>` (401 not logged in, 403 wrong role).

| Method and path | Who | Success | Other errors |
|---|---|---|---|
| POST /auth/register | Public, creates `user` only | 201 `{userId}` | 400, 409 |
| POST /auth/login | Public; `email` or `investigatorId`, plus `password` | 200 `{token, role, name}` | 400, 401 |
| POST /complaints | User | 201 `{complaintId, status}` | 400 |
| GET /complaints | User, own only | `{complaints:[{complaintId,title,amount,status}]}` | |
| GET /complaints/:complaintId | Owner or investigator | detail with `evidence` | 404 |
| POST /complaints/:complaintId/evidence | Owner; multipart `file`, PNG/JPG/PDF, 5 MB | 201 `{evidenceId,fileName}` | 400, 404, 413 |
| GET /investigator/complaints?status= | Investigator | `{complaints:[{complaintId,userName,amount,status}]}` | |
| PATCH /investigator/complaints/:complaintId | Investigator; `{status,remark}`; notifies user | `{complaintId,status}` | 400, 404 |
| POST /datasets | Investigator; multipart CSV | 201 `{datasetId,rows}` | 400 |
| POST /datasets/:datasetId/analyze | Investigator | 202 `{datasetId,status:"PROCESSING"}` | 404, 409 |
| GET /datasets/:datasetId | Investigator | `{datasetId,status,flaggedAccounts}` | 404 |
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
| GET /model/metrics | Investigator | `{version,precision,recall,lastTrainedAt}` | |
| POST /internal/analyze | Node → Python only | `{accounts:[{accountId,riskScore,riskLevel,reasons}]}` | 400, 500 |

Values: complaint `SUBMITTED, UNDER_REVIEW, RESOLVED, REJECTED`; case `OPEN, CLOSED`;
risk `LOW 0-39, MEDIUM 40-69, HIGH 70-100`; amounts in rupees; times ISO 8601.

## 3. Extra endpoints the frontend calls (not in the Contract)
| Method and path | Who (proposed) | Shape used by the frontend |
|---|---|---|
| GET /cases | Investigator | `{cases:[...]}` |
| GET /me, PATCH /me | Logged in, own | profile object without password |
| POST /me/password | Logged in, own | `{currentPassword,newPassword}` → `{changed:true}` |
| DELETE /complaints/:id/evidence/:evidenceId | Owner | `{deleted:true}` |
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
| 02 | Register, login, JWT, password hashing, role checks, login rate limit (see D3) |
| 03 | PostgreSQL, schema, migrations |
| 04 | User complaints |
| 05 | Evidence upload and delete |
| 06 | Investigator complaint review |
| 07 | Notifications and dashboard |
| 08 | Dataset upload and CSV validation |
| 09 | Python service and analysis job |
| 10 | Behaviour features, ML scoring, business rules, explanations |
| 11 | Account results and network graph |
| 12 | Cases, case list and audit history |
| 13 | PDF reports |
| 14 | Profile, password change, support |
| 15 | Model metrics, monitoring, retraining |
| 16 | Security review, integration testing, deployment |

Extra endpoints and fields should be added to the Contract before their phase ("change this file first").
