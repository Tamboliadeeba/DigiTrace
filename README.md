# DigiTrace: Mule Account Detection page

## See it first (no install, needs only Node)
    node mock-server/server.js
Open http://localhost:5000, upload `mock-server/sample-transactions.csv`, then click **Run Detection Analysis**.
This uses SAMPLE data. Stop this server before starting your real backend (same port).

## Add it to your project
1. Copy `frontend/src/features/mule-detection/` into your React app's `src/features/`.
2. Edit `config.js`: your route paths, and the storage key where login saves the JWT.
3. Add the route (react-router), inside your investigator-only route guard:

       import MuleAccountDetectionRoute from './features/mule-detection/MuleAccountDetectionRoute';
       <Route path="/investigator/mule-detection" element={<MuleAccountDetectionRoute />} />

4. If your dashboard already has a sidebar and header (likely), use them and switch ours off:

       <MuleAccountDetectionRoute showSidebar={false} showHeader={false} />

   With `showHeader={false}` the page's search box is not shown.
   Then delete `components/shell/` and its import if you want no second sidebar in the code.
5. Your backend must allow CORS from the frontend's address (or use a dev proxy).

The `.png` import works in Vite and Create React App. No new packages besides React (and react-router for the route file).

## Check against your backend
- **Investigator ID:** the login response does not include it. It is read from the JWT payload
  (`investigatorId`, `userId` or `sub`) or a stored `investigatorId` value.
- **Status before analysis:** the contract lists PROCESSING, COMPLETED, FAILED only. Results load on COMPLETED.
- **Network page:** receives `?datasetId=...&accountId=...`. It must read these to highlight the account.
- **Token storage:** the token is read from localStorage or sessionStorage, not from cookies.

## What the current API cannot provide
| Item | What the page shows |
|---|---|
| Mule classification | "High-Risk Accounts Requiring Review" (same number as High-Risk Accounts) |
| Accounts under review, investigation status | "Not available" |
| Detection date | "Not available" |
| Growth percentages | Omitted. Card graph lines are decoration only |
| Per-stage progress | Overall dataset status only |
| Behaviour indicators | Marked "Supported" when the wording of a backend reason matches (keyword match) |
| Dataset list | Last dataset ID is remembered in the browser; you can also type an ID |
| Search of cases | Search covers account and transaction IDs of the loaded dataset |

Duplicate-case protection is per browser. Real protection needs a backend check.

## Proposed API extensions (not implemented)
- `GET /api/datasets` : list datasets
- Add `detectedAt`, `reviewStatus`, `muleClassification` and `indicators[]` to account responses
- `GET /api/cases?datasetId=` : find existing cases

## Differences from the screenshot
Your seven-colour rule replaces the green and red (online dot, badges, growth figures).
The breadcrumb says Home, as written in your brief. A dataset bar was added for upload and status.
The logo is cropped from the screenshot; replace it with your original logo file.
