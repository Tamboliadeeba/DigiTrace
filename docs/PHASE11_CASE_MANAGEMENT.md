# Phase 11: Case Management and Investigation History

> Built without access to the DigiTrace repository or BACKEND_NOTES.md. Tested
> with stand-in login and stand-in complaints/datasets tables. Do the steps
> below, then check it against your real project.

## Integration

1. **Check for existing case tables.** If you already have them, do not run the
   migration; adapt `case.repository.cjs` to them instead.
2. **Check the references** in `backend/migrations/011_case_management.sql`:
   `complaints(complaint_id)` and `datasets(dataset_id)`, both TEXT/VARCHAR and
   unique. Rename the file to follow your migration numbering.
3. **Back up, then run the migration once** (PostgreSQL 11+):
   `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/migrations/011_case_management.sql`
4. **Copy** `backend/src/cases/` into your backend and register it:

   ```js
   const cases = require('./cases/index.cjs');
   // ES modules: import cases from './cases/index.cjs';

   const service = cases.createCaseService({
     repository: cases.createCaseRepository(pool),        // your pg Pool
     getInvestigatorId: (user) => user.investigatorId,    // match your JWT payload
   });
   app.use('/api/cases', cases.createCaseRouter({
     service,
     authenticate: yourJwtMiddleware,        // must set req.user
     requireInvestigator: yourRoleMiddleware,
   }));
   ```
   If `/api/cases` already has a mock or stub route, remove that one.
5. **Edit `SCHEMA`** in `case.repository.cjs` if your complaint columns are not
   `complaint_id, title, amount, status` or dataset columns not
   `dataset_id, status`.

**If your JWT holds a database user ID rather than `INV001`**, the history "by"
field will show that ID. Return the investigator code from `getInvestigatorId`.

## Architecture

routes (auth, validation) -> service (business rules, access) -> repository
(parameterised SQL, transactions) -> PostgreSQL. Node only; Python is unchanged.

## Database changes

| Object | Purpose |
|---|---|
| `cases` | one case: complaint, dataset, status, creator, timestamps |
| `case_history` | history entries: id, case, action, investigator, remark, time |
| `case_number_seq` | CASE001, CASE002, ... (numbers can have gaps) |
| triggers | block UPDATE, DELETE and TRUNCATE on `case_history` |

Nothing existing is altered or deleted. Because of the foreign keys, a complaint
or dataset that has a case can no longer be deleted. A reset or seed script that
truncates those tables with CASCADE will now fail.

`created_by` and `investigator_id` have no foreign key because your
investigator table is unknown. Add one once you know its name and key.

The triggers stop changes through the application. A database owner can still
disable them, so run the app as a role that does not own the tables.

## Business rules (decisions to confirm)

- One case per complaint + dataset pair, ever. A second request returns 409;
  reopen the existing case instead.
- A closed case can be reopened.
- A remark without a status change: PATCH with the **current** status plus a
  remark. This keeps the contract's request shape.
- Remarks are optional, up to 2000 characters.
- Closing a case never changes the complaint status.
- Creating a case never runs or changes dataset analysis. The dataset may be in
  any status.

## API

All routes need an investigator JWT. Any investigator ID in the body is ignored.

### POST /api/cases
`{ "complaintId": "CMP001", "datasetId": "DS001" }` ->
201 `{ "caseId": "CASE001", "status": "OPEN" }`

### GET /api/cases?status=OPEN  (NOT in API Contract Draft v1)
Required by the frontend. `status` is optional; newest first.

```json
{ "cases": [{ "caseId": "CASE001", "status": "OPEN",
  "complaintId": "CMP001", "datasetId": "DS001", "createdBy": "INV001",
  "createdAt": "2026-12-28T15:00:00+05:30",
  "updatedAt": "2026-12-28T15:00:00+05:30",
  "complaintTitle": "UPI fraud", "amount": 50000,
  "complaintStatus": "SUBMITTED", "datasetStatus": "COMPLETED" }] }
```
**This shape is an assumption.** Compare it with what your dashboard reads.

### GET /api/cases/:caseId
The same fields as above, plus history, oldest first:

```json
{ "history": [{ "id": 1, "action": "CASE_CREATED", "by": "INV001",
  "at": "2026-12-28T15:00:00+05:30", "remark": null }] }
```
Actions: `CASE_CREATED`, `REMARK_ADDED`, `CASE_CLOSED`, `CASE_REOPENED`.

To open the dataset from a case, use `datasetId` with the existing
`/api/datasets/:datasetId` routes (accounts, graph).

### PATCH /api/cases/:caseId
`{ "status": "CLOSED", "remark": "Report submitted" }` ->
`{ "caseId": "CASE001", "status": "CLOSED" }`
The status change and history entry are saved in one transaction.

### Errors: `{ "error": "..." }`
400 bad input, 401 not logged in, 403 wrong role or no access, 404 case,
complaint or dataset not found, 409 duplicate case or same status without a
remark, 500 unexpected error.

## Contract changes to record

GET /api/cases (new); POST adds 409; PATCH adds 409; GET by ID adds fields
beyond `caseId, status, history`.

## Access control

The contract defines no case ownership, so every investigator can see every
case. To restrict, pass `canAccessCase`, `canAccessComplaint` and
`canAccessDataset` to the service.

## Frontend integration: not done

The frontend code was not available, so no frontend file is changed. Mock mode
is therefore as it was; real mode needs checking against your API client and
case pages.

## Test results (2026-12-31)

Node 22, PostgreSQL 16, Express 5: **10 of 10 passed** - auth and roles, missing
complaint/dataset, bad input, creation and JWT identity, duplicates (including
5 simultaneous requests), status changes, remarks, history order, complaint
status unchanged, invalid updates, list and filter, access hooks, rollback when
history fails, append-only history.

**Not tested:** your real login, schema, frontend and earlier phases.

## Known limitations

- The list has no pagination.
- `GET /api/dashboard` `openCases` is not changed here. If it is hard-coded, it
  can use `SELECT count(*) FROM cases WHERE status = 'OPEN'`.
- Case times are shown in IST.

## Run the tests

From the unzipped folder (not your project):

```bash
cd backend
npm install express pg jsonwebtoken
TEST_DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/YOUR_DEV_DB \
  node --test tests/cases/cases.e2e.test.cjs
```
PowerShell: set `$env:TEST_DATABASE_URL` first, then run the `node --test` line.
The test creates its own schema and drops only that.

## Files

All new: `backend/src/cases/` (6), one migration, one test, this document.
You modify: the Express app and the API contract.
