# Phase 14: Alerts

## Setup
1. Copy `backend/`, `src/` and `docs/` into the project root.
2. `psql "$DATABASE_URL" -f backend/migrations/014_alerts.sql`
3. Mount the routes (use your own pool and middleware names). ES modules: use `import` instead of `require`.

       const alertRoutes = require('./alerts/routes.cjs');
       app.use('/api/investigator/alerts', alertRoutes({ pool, auth: [requireLogin, requireInvestigator],
         getInvestigatorId: (req) => req.user.investigatorId }));

4. After analysis results are saved (and after marking a run FAILED):

       const { generateAlerts } = require('./alerts/generate.cjs');
       const outcome = await generateAlerts(pool, { datasetId, status: 'COMPLETED', result, modelVersion: 'v1' }, notify);

   `outcome.ok === false` means generation failed: log it and call again. Retries create no duplicates.
   `notify(client, alert)` must insert investigator notifications into your existing table using `client`.
5. Frontend: add a protected investigator route.

       const api = import.meta.env.VITE_USE_MOCK === 'true' ? mockAlertsApi : createAlertsApi(request);
       <AlertsPage api={api} />

   Define `api` outside the component so it is not recreated on every render.
6. Test: `node --test backend/test/alerts.rules.test.cjs`

## API contract addition (add to the contract first)
All investigator only. Errors: `{ "error": "..." }` with 400, 401, 403, 404, 409, 500.
- GET /api/investigator/alerts?status&severity&alertType&datasetId&from&to&page&limit
- GET /api/investigator/alerts/statistics
- GET /api/investigator/alerts/:alertId (includes history)
- PATCH /api/investigator/alerts/:alertId/status `{ "status", "remarks" }`

## Rules
- HIGH risk account: score 90-100 is CRITICAL, 70-89 is HIGH (only when riskLevel is HIGH).
- Completed analysis: INFO. Failed, invalid or incomplete: MEDIUM.
- Status: NEW > ACKNOWLEDGED > UNDER_INVESTIGATION > RESOLVED. ACKNOWLEDGED may go straight to RESOLVED.
  Any open status may be DISMISSED.
- Duplicates: unique hash of dataset, type, subject, score and model version.

## Not included
- Transaction and network alerts stay inactive: the contract's Python response has no such findings.
  To enable, agree a contract change adding `findings: [{ category: "TRANSACTION"|"NETWORK", ref, severity,
  explanation, title?, accountId?, transactionId?, metrics?, relatedAccounts? }]`.
- Alert assignment, case linking, dashboard widget, notification insert and click-through link.
- Investigator and dataset ids have no foreign keys (existing schema not seen).
