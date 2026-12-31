# Phase 13: Investigator dashboard analytics

**Status: not yet integrated with DigiTrace.** Written from the Phase 13 specification only. The repository and API Contract Draft v1 were not reviewed.

## Check these against your project first
- Table, column and status names: `backend/analytics/config.cjs` (all assumed).
- Response shape: follows the specification's suggested structure, not your contract.
- Extra fields to add to the contract: `percentages`, `complaintCaseSummary`, `datasetSummary.totalRowsProcessed`, `datasetSummary.recentUploads`, `unavailable`.
- Error bodies (`{ "error": "..." }`) in `route.cjs`: match your format.

## Install
1. Copy `backend/analytics` into `backend/` and the two frontend folders into `src/`.
2. Edit `config.cjs`, and set `access` to `'all'` or `'own'` (there is deliberately no default).
3. Mount the route with your pool and middleware (ESM shown):

       import express from 'express';
       import { createAnalyticsRouter } from './analytics/route.cjs';
       import config from './analytics/config.cjs';
       app.use('/api/investigator/dashboard',
         createAnalyticsRouter({ express, pool, config, authenticate, requireInvestigator }));

4. Optional: run `backend/migrations/013_analytics_indexes.sql` after checking names.
5. Frontend: in `src/api/index.js`, follow your `VITE_USE_MOCK` convention:

       export const getDashboardAnalytics = USE_MOCK
         ? mockDashboardAnalytics
         : () => fetchDashboardAnalytics(client.get);   // adapt to your client.js

6. In the existing dashboard:

       const { data, loading, error, refresh } = useDashboardAnalytics(getDashboardAnalytics);

   Pass `data` to your existing cards and `toRiskChart(data)` etc. to your existing charts.
   Show "unavailable" for `null` and an empty state for `[]`.

## Endpoint
`GET /api/investigator/dashboard/analytics?days=30&limit=10`, investigators only.
`days` (1-365): number of most recent dates that have data, for both trends (dates with no activity are omitted).
`limit` (1-50): recent activities and uploads.
Responses: 200, 400 (bad parameter), 401/403 (your middleware), 500.
The separate sub-endpoints were not added; one call serves the initial load.

Response: `overview`, `riskDistribution`, `transactionSummary`, `activity { caseCreationTrend, transactionTrend, recentActivities }`, `datasetSummary`, `complaintCaseSummary`, `unavailable`.

## Calculations
| Statistic | Rule |
|---|---|
| Complaint, case, dataset counts | Rows grouped by configured status names; totals include unlisted statuses |
| Risk counts | Latest assessment per account across analysed datasets; stored level used unchanged |
| Average score, percentages | Over those accounts; `null` if there are none |
| Transactions | Analysed datasets only. Rows with the same reference, sender, receiver, amount and time count once. Rows without a reference are never merged |
| Unique accounts | Distinct senders and receivers of those transactions |
| Rows processed | Sum of stored row counts of analysed datasets (includes cross-dataset repeats) |
| Dates | Grouped in Asia/Kolkata; columns are assumed to be `timestamptz` |

## Access, errors, performance
- With `access: 'own'`, cases, history and datasets (plus their transactions and risk) are limited to the investigator. Complaint counts stay global.
- A missing table or column makes that section `null` and lists it in `unavailable`. Other database errors return 500, never zeros.
- All queries run in one read-only snapshot, using SQL aggregation. Cross-dataset de-duplication sorts every analysed transaction on each load (twice). It has not been load-tested; use stored summaries if it is slow.

## Not included
- Incoming/outgoing counts: they need a reference account or a direction column.
- Network analysis findings: the stored structure is unknown.
- Changes to your dashboard pages.

## Tests
    TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/empty_scratch_db node --test backend/tests/analytics.test.cjs
Needs `psql` and an empty database (the tests create tables there).
Result on PostgreSQL 16 with the assumed schema: 9 passed, 0 failed.
Not tested: Express mounting, real JWT and role middleware, the `pg` driver, React hook and chart rendering, mock-mode switching, earlier modules.
