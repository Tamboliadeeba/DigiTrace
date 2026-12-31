# Phase 18: Business rules

## API contract update (add to the contract first)
Investigator only. Errors: `{ "error": "..." }` with 400, 401, 403, 404, 500.
- GET /api/investigator/fraud-rules, /statistics, /:ruleId
- PATCH /api/investigator/fraud-rules/:ruleId `{ description?, params? }` (rule admins)
- PATCH /api/investigator/fraud-rules/:ruleId/status `{ enabled }` (rule admins)
- GET /api/datasets/:datasetId/rule-results and /accounts/:accountId/rule-results

POST /internal/analyze (backward compatible): request may add `rules` (without it, Python uses rules.json).
Response adds `accounts[].ruleAssessment`, `ruleErrors`, `skippedRows`.

## Wiring
1. `psql "$DATABASE_URL" -f backend/migrations/018_fraud_rules.sql`
2. Python: copy `business_rules/` into the analysis service (needs pandas 2+, networkx). After ML scoring:

       from business_rules.engine import enrich
       response = enrich(request_body, ml_response)

3. Node analysis workflow:

       const rules = await loadRules(pool);          // send as `rules` to /internal/analyze
       await saveRuleResults(pool, datasetId, response.accounts);

4. Routes (ES modules: use `import`):

       const r = ruleRoutes({ pool, auth: [requireLogin, requireInvestigator], getInvestigatorId,
         canManage: (req) => false,                   // your admin permission check
         audit: async (client, entry) => { /* Phase 17 audit insert using client */ } });
       app.use('/api/investigator/fraud-rules', r.rules);
       app.use('/api/datasets/:datasetId', r.results);

5. Frontend: `<FraudRulesPage api={api} />` on a protected investigator route, where
   `api` is `mockRulesApi` if VITE_USE_MOCK, else `createRulesApi(request)` (define outside the component).

## Combined score
ML score is stored unchanged. Rules add points by severity (LOW 5, MEDIUM 10, HIGH 20, CRITICAL 30),
strongest rule per group only (amount, activity, flow, network), capped at 40, total capped at 100.
One group alone cannot push an account into HIGH. No ML score means no combined score.
These weights are starting choices, not validated. The ML model may already use similar signals.

## Test
    cd python_service && python -m unittest discover -s tests -t .
