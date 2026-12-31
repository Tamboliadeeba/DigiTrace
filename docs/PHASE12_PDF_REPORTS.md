# Phase 12: PDF Investigation Reports

> Built without access to the DigiTrace repository or frontend. Tested with
> stand-in login and tables. **Needs Phase 10 (`graph_analysis`) and Phase 11
> (`cases`, `case_history`) to be installed first.**

## Integration

1. Copy `python-service/report_generation/` **next to** `graph_analysis/`.
   Merge `requirements-report.txt` into your requirements.
2. FastAPI (with your existing internal-auth dependency):

   ```python
   from report_generation import router as report_router
   app.include_router(report_router, dependencies=[Depends(YOUR_INTERNAL_AUTH)])
   ```
3. Copy `backend/src/reports/` and register it in Express:

   ```js
   const reports = require('./reports/index.cjs');
   // ES modules: import reports from './reports/index.cjs';

   const reportService = reports.createReportService({
     repository: reports.createReportRepository(pool),
     pythonUrl: process.env.PYTHON_SERVICE_URL,
     internalHeaders: { /* what Node already sends to Python */ },
     // canAccessCase: the same rule you gave Phase 11
   });
   app.use('/api/cases', reports.createReportRouter({
     service: reportService,
     authenticate: yourJwtMiddleware,
     requireInvestigator: yourRoleMiddleware,
   }));
   ```
   Remove any stub route for `/api/cases/:caseId/report`.
4. Check `SCHEMA` in `report.repository.cjs`. Columns under `optional` print as
   "Not recorded" when the name does not match, **so compare each one** or real
   information will silently be left out. In particular: filename, upload date,
   uploader, completion time, detection reasons, model version and features.
5. Frontend: call your existing report button through your API client, or use
   `frontend-example/downloadReport.js` (no extra libraries). Leave mock mode as
   it is. Add a loading flag around the call and show `error.message`.

## Architecture

Express (JWT, role, case access) -> reads everything in one read-only database
snapshot -> `POST /internal/report` (FastAPI) -> Pandas statistics, Phase 10
network analysis, ReportLab -> PDF bytes -> browser download.

| File | Job |
|---|---|
| generator.py | validation, page layout, header, footer, page X of Y |
| sections.py | report sections |
| analysis.py | transaction statistics |
| chart.py | static vector network diagram (ReportLab, no image files) |
| styles.py / helpers.py | palette, safe text, tables |

## Report sections

Cover, executive summary, case and complaint, dataset, transaction analysis,
AI/ML risk assessment, account relationships (with diagram and indicators),
investigation history, conclusion. Footer on every page.

- Risk scores, levels, reasons and history are printed as stored. Statistics and
  network indicators are calculated from the stored transactions at generation
  time.
- The conclusion is fixed wording filled with counts. It never declares fraud.
- Limits: 200 accounts in the risk table, reasons for 100 HIGH/MEDIUM accounts,
  40 indicators, 20 rows of connectivity, 24 accounts in the diagram. The report
  says when accounts or indicators are left out.

## Storage

Reports are generated on demand and **not stored**: no new tables, no temporary
files, nothing to clean up, no stored file for another user to fetch. Each has a
unique report ID, which is written to the server log with the case ID. It cannot
be looked up later, and two downloads get two IDs. If you must prove which PDF
was issued, add a table storing the ID, investigator, time and a file hash.

No database changes. No investigation history is added or edited.

## API

`GET /api/cases/:caseId/report`, investigator JWT.
200: `application/pdf`, `attachment; filename="DigiTrace_CASE001_Investigation_Report.pdf"`,
`Cache-Control: private, no-store`.

| Status | Meaning |
|---|---|
| 400 | invalid case ID |
| 401 / 403 | not logged in / wrong role or no access |
| 404 | case, complaint or dataset not found |
| 409 | analysis not completed, or no results or transactions |
| 500 | generation failed |
| 503 | Python service unreachable or timed out (120 s) |

Errors are `{ "error": "..." }`.

**Contract changes to record:** this endpoint gains 400, 409 and 503; internal
`POST /internal/report` is new.

## Test results (2026-12-31)

Python 3.13, ReportLab 5.1.3, FastAPI 0.170.8, Node 22, PostgreSQL 16.

- pytest: 14 passed (sections and values, page numbers, missing optional and
  mandatory data, hostile and very long text, large data, diagram, internal route).
- node:test with PostgreSQL and FastAPI: 5 passed (headers, repeat download,
  history unchanged, 400/401/403/404/409/503, access rule).
- With the real Phase 11 migration and router: create, close, report, frontend
  helper (with a stubbed browser DOM). 50,000 transactions: about 1.2 s,
  19 pages.
- Phase 10 (21) and Phase 11 (10) tests passed.
- Pages were rendered to images and inspected (sample and large report).

**Not tested:** your login, schema, Phase 09 output, frontend page, a real browser.

## Known limitations

- The default font covers Latin text only. Other characters, including Hindi and
  Marathi, print as `?` with a note. `REPORT_FONT` and `REPORT_FONT_BOLD` can
  point to .ttf files, but Indian scripts also need text shaping, which this
  module does not do.
- The brand is a text wordmark, not your logo file.
- There is no complaint category or completion time unless your tables have them.
- Network results are computed now, so they can differ from an earlier report if
  the data was re-analysed.
- Very large datasets are sent from Node to Python on every download.
- PDFs are not password-protected or signed.

## Run

Start your Python service as usual (install `reportlab` first).

To test from an unzipped copy, first copy Phase 10's `graph_analysis/` into
`python-service/`, then:

```bash
cd python-service
pip install -r requirements-report.txt pytest httpx pypdf uvicorn
python -m pytest -q tests/test_report.py
python ../samples/make_sample_report.py

# terminal 1
cd backend
python -m uvicorn test_app:app --app-dir tests/reports --port 8766
# terminal 2
cd backend
npm install express pg jsonwebtoken
TEST_DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/YOUR_DEV_DB \
PYTHON_URL=http://127.0.0.1:8766 node --test tests/reports/report.e2e.test.cjs
```
PowerShell: set `$env:TEST_DATABASE_URL` and `$env:PYTHON_URL` first.

## Files

All new. You modify: the FastAPI app, the Express app, requirements, the report
button handler and the API contract.
