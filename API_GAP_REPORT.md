# API gap report – Investigation Cases vs. API Contract (Draft v1)

Everything under "Proposed" does **not exist yet**. Agree it in the contract before coding it.

## Gaps
| Needed by the screen | In v1 |
|---|---|
| List, search, filter, paginate cases | No |
| Total / under-investigation / resolved counts | No (`openCases` only) |
| Account reference, fraud category, risk score, transaction count | Not on a case |
| Assigned investigator, assignment | No |
| complaintId / datasetId on case details | No |
| Historical trends | No |
| Notification type or related case ID | No |

## Proposed extensions

### A. GET /api/cases  (flag: caseListEndpoint)
Query: `search, status, riskLevel, startDate, endDate, page, limit`.
Dates are `YYYY-MM-DD`, inclusive; agree the timezone (suggested: Asia/Kolkata).

```json
{ "cases": [ { "caseId": "CASE001", "complaintId": "CMP001", "datasetId": "DS001",
    "accountReference": "ACC-10482", "fraudCategory": "Mule Account", "riskScore": 94,
    "assignedInvestigator": "INV001", "createdAt": "2026-12-28T15:00:00+05:30",
    "status": "OPEN" } ],
  "pagination": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 } }
```

### B. GET /api/cases/statistics  (flag: statisticsEndpoint)
```json
{ "totalCases": 0, "activeCases": 0, "underInvestigation": 0, "resolvedCases": 0 }
```
"Under investigation" has no definition while status is only OPEN/CLOSED. Define it
first, or leave the field out (the card then shows "—"). Register this route
**before** `/api/cases/:caseId`, or "statistics" is read as a case ID.

### C. Extra fields on GET /api/cases/:caseId
`complaintId, datasetId, accountReference, fraudCategory, riskScore, transactionCount,
assignedInvestigator, createdAt, updatedAt`
The UI displays them as soon as they are returned; no flag needed.
POST /api/cases takes no account ID, so the backend must define which account a case refers to.
It also has no source of fraud category in v1.

### D. Assignment (not implemented in the UI)
`PATCH /api/cases/:caseId/assignment` with `{ "investigatorId": "INV002" }`.
Decide who may assign, validate the target is an investigator, and audit every change.

## Backend checks (the frontend cannot enforce these)
- [ ] Verify the JWT on every case, report, dataset and notification route
- [ ] Require the investigator role (403 otherwise)
- [ ] Validate IDs and status on the server
- [ ] Return errors as `{ "error": "..." }`
- [ ] Audit-log case creation, status changes and report downloads
- [ ] CORS limited to your frontend origin; `Cache-Control: no-store` on reports
- [ ] If `baseUrl` is cross-origin, allow the `Authorization` header
