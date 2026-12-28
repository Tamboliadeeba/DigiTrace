# DigiTrace: Investigation Reports + Mule Account Detection

## See it first (needs only Node)
    node mock-server/server.js
Open http://localhost:5000. It opens on Investigation Reports with SAMPLE data: pick CASE001,
enter account ACC_A, click **Generate Report**. Stop this server before starting your backend.

## Add to your project
1. Copy BOTH folders in `frontend/src/features/` into your `src/features/`.
   The reports page reuses the sidebar, header, sign-in and API code in `mule-detection/`.
   **Already copied the earlier Mule page? Keep your edited `config.js`, replace the rest.**
2. Check `mule-detection/config.js` (routes, token storage key).
3. Add the route inside your investigator-only guard:

       import InvestigationReportsRoute from './features/investigation-reports/InvestigationReportsRoute';
       <Route path="/investigator/reports" element={<InvestigationReportsRoute />} />

4. If you already have a sidebar and header, pass `showSidebar={false} showHeader={false}`.
   The search box lives in the header, so hiding it also removes table search.

## How "Generate Report" works
The API has no endpoint to create a report. The page reads the case, dataset, accounts and graph,
and compiles a **draft** on screen. "Save draft as PDF" uses the browser's print dialog.
"View / Download case PDF" calls `GET /api/cases/:caseId/report`; the server decides its contents,
so your report type, sections and dates do not affect it.

## API limitations
| Need | Current behaviour |
|---|---|
| List of cases | Only cases created from the Mule page in this browser, or type an ID |
| Case's dataset | GET case does not return it; taken from that record, or typed by you (not verified) |
| Report ID, review status | "Not assigned"; no review action |
| Statistics | "Not Available" |
| Report history and activity | Kept in this browser only; viewing again rebuilds from current data |
| Transaction data | Taken from the graph endpoint |

History is browser storage, not an audit record.

## Proposed API extensions (not implemented)
- `POST /api/cases/:caseId/reports` with accountId, reportType, dateRange, sections
- `GET /api/reports`, `GET /api/reports/:reportId/activity`, `PATCH /api/reports/:reportId/review`
- `GET /api/cases` to list cases, and return `datasetId` from `GET /api/cases/:caseId`

To switch to server storage, replace `services/reportRepository.js`.
