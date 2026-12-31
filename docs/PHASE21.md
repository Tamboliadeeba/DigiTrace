# Phase 21: Account intelligence (backend)

**Status: module only, not integrated.** Written from the specification; the repository, schema and API Contract were not reviewed. No frontend code.

## Connect
1. Copy `backend/accounts`. Edit `config.cjs`: table and column names, `access`, and set missing optional tables to `null`.
2. Mount:

       app.use('/api/investigator/accounts',
         createAccountRouter({ express, pool, config, guards: [authenticate, requireInvestigator], audit }));

3. Audit (optional). With the Phase 17 module add to the CASES list in `audit/events.cjs`:
   `'account.viewed': 'Account details viewed'`, then pass `audit: (e) => record(pool, e)`.
4. Optional: `backend/migrations/021_account_indexes.sql`.

## API (read-only, add to your contract)
All single-account endpoints require `datasetId`. Responses are `{ success, data }`.

| GET `/api/investigator/accounts...` | Query | Data |
|---|---|---|
| (root) | datasetId, q, riskLevel, minScore, maxScore, activity, hasRules, caseStatus, sort, order, page, limit | accounts, pagination |
| `/statistics` | datasetId | totalAccounts, analysedAccounts, high, medium, low, accountsWithRules, accountsWithCases |
| `/:accountId` | datasetId | summary, activity, riskAssessment, relatedCases, relatedComplaints |
| `/:accountId/transactions` | direction, counterparty, q, startDate, endDate, minAmount, maxAmount, sort, order, page, limit | transactions, pagination |
| `/:accountId/relationships` | datasetId | nodes, edges, truncated (Cytoscape.js elements) |
| `/:accountId/risk-assessment` | datasetId | ml, ruleFindings, triggeredRuleCount, highestRuleSeverity |
| `/:accountId/investigation-history` | datasetId | assessments, caseHistory, auditActivity |

`sort`: lastActivity, riskScore, transactions (accounts); time, amount (transactions). `activity`: both, incoming_only, outgoing_only. `limit` max 100.
Errors: 400, 401/403 (your guards), 404 (no such account, or not permitted), 500.

## Rules
- An account is one (dataset, account ID) pair. The same ID in two datasets appears twice and is counted twice.
- Risk is the latest stored assessment; ML results and rule findings are never combined or recalculated.
- `null` means not available. Show it differently from zero or an empty list.
- Cases and complaints appear only through the link tables. **If you have no such tables, those features do not work**; the links have to be recorded first.
- Transaction `riskIndicators` are rule findings that list that transaction reference.
- With `access: 'own'`: datasets, cases, case history and audit activity are limited to the investigator. Related complaint IDs and statuses are not limited by assignment.
- Dates are Asia/Kolkata days. Activity covers the latest 90 days with transactions.
- Relationships are direct neighbours only, up to 100 edges by amount. Your NetworkX analysis is not called or changed.

## Limits
- No combined assessment and no new detection logic.
- No notifications: viewing a page is not an event that warrants one.
- The directory and statistics aggregate transactions on each request; pass `datasetId` for large data. Not load-tested.

## Tests
    TEST_DATABASE_URL=postgresql://user@localhost/empty_scratch_db node --test backend/tests/accounts.test.cjs
Result on PostgreSQL 16 with made-up tables: 7 passed, 0 failed.
Not tested: your app, real Express, the `pg` driver, your login, frontend and earlier modules.
