# Phase 19: Model monitoring and retraining

## API contract update (add to the contract first)
Investigator only. Errors 400, 401, 403, 404, 409, 500 as `{ "error": "..." }`.
- GET /api/model/metrics (same fields as before), /overview, /performance, /versions, /versions/:versionId,
  /drift, /prediction-statistics, /retraining/:jobId
- Model managers: POST /api/model/retraining `{ datasetId }`, POST /versions/:versionId/approve | activate | rollback
- Internal: POST /internal/train `{ versionId, datasetId, transactions, labels }`
- Internal: /internal/analyze request may add `modelVersion: { versionId, sha256 }`

## Wiring
1. `psql "$DATABASE_URL" -f backend/migrations/019_model_monitoring.sql` (registers your current model as v1).
2. Node: remove your old /api/model/metrics route, then

       app.use('/api/model', modelRoutes({ pool, auth: [requireLogin, requireInvestigator], getInvestigatorId,
         canManage: (req) => false,          // your model-manager permission check
         audit: async (client, entry) => {}, // replace with the Phase 17 audit insert
         train: async ({ versionId, datasetId }) => { /* load labelled data, POST to /internal/train, return JSON; throw if not ok */ } }));
       await failStaleJobs(pool);

3. Python `/internal/train`: return
   `train(versionId, transactions, labels, build_features, make_estimator, MODEL_DIR)`.
   `build_features` MUST be the same function your analysis uses; `make_estimator` returns a classifier with predict_proba.
   Pass `active=` to compare with the current model. MODEL_DIR must be private and persistent.
4. Analysis, required for activation to have any effect:
   - Node: get `activeVersion(pool)` and send versionId and sha256 to Python.
   - Python: if sha256 is set, use `load_model(MODEL_DIR, versionId, sha256)`; if null, use your existing model.
   - Python: also return `quality(transactions)` and `drift(baseline, transactions)`.
   - Node: call `recordRun(pool, ...)` for successful and failed runs.
5. v1 has no drift baseline. Run `make_baseline(original_training_transactions)` and save it in
   `ml_model_versions.baseline` for v1.
6. Frontend: `<ModelMonitoringPage api={api} />`; api = mockModelApi or createModelApi(request).

## Method
- Labels are per account (0 or 1). Stratified 75/25 account split, seed 42. Suspicious means score >= 0.7.
- Shared transactions between train and test accounts can leak information; a time-based split is stricter.
- The current model may have trained on some test accounts, which flatters its comparison score.
- Drift: PSI over amount and per-account count, incoming, outgoing, destinations. Not model-specific features.

## Test
    cd python_service && python -m unittest discover -s model_tests -t .
