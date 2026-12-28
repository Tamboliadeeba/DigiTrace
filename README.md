# DigiTrace – Transaction Analysis page

## Try it on its own
    npm install
    npm run dev          # http://localhost:5173
Your Node backend must be running at http://localhost:5000/api and must allow CORS
from http://localhost:5173. Log in with an investigator account.

## Add it to your existing React project
1. Copy `src/features/transaction-analysis/` into your project's `src/features/`.
2. `npm install lucide-react react-router-dom` (skip any you already have).
3. Edit `config.js`: route paths, and the localStorage keys your login uses for
   the token, role, name and investigator ID.
4. Add the route inside your existing protected investigator routes:

       import TransactionAnalysisPage from './features/transaction-analysis/TransactionAnalysisPage';
       <Route path="/transaction-analysis" element={<TransactionAnalysisPage onToggleSidebar={yourToggleFn} />} />

5. You already have a sidebar: keep it and delete the `optional/` folder. Pass your
   sidebar's toggle function as `onToggleSidebar`. For its Alerts badge, wrap your layout in
   `NotificationsProvider` and read `useNotifications().unread` (both in
   `hooks/useNotifications.jsx`), so notifications are polled only once.
   If you have no sidebar, render `optional/InvestigatorShell` as the route element instead.
6. If your dashboard already has a top header, remove `<TransactionAnalysisHeader>` from the page.
   If it already has an API service, point `services/apiClient.js` at it.

Do not copy `src/main.jsx` (test runner with its own test login).

The project assumes Vite. For Create React App, replace `import.meta.env.VITE_API_BASE_URL`
in `config.js` with `process.env.REACT_APP_API_BASE_URL`.

## Where this differs from the screenshot (the API cannot supply these)
| Screenshot | This page |
|---|---|
| Flagged Transactions | Flagged Accounts (`flaggedAccounts`) |
| Suspicious Amount | Total amount of all transactions |
| High-Risk Transactions | High-risk accounts |
| Growth percentages | Omitted. Card graph lines are decoration only |
| Transaction Type filter and column | Omitted |
| Category donut (UPI, IMPS…) | Account risk donut |
| Per-transaction risk score | Sender and receiver account levels |
| Normal / Flagged chart lines | Amount, count, amount linked to HIGH-risk accounts |

The palette rule also replaces the green "Online" dot with cyan. The breadcrumb says
"Home" as your text asks. The buttons at the bottom right of the screenshot were left out.

## Behaviour to know about
- "Suspicious Transactions" lists transactions where the sender or receiver is HIGH or
  MEDIUM risk. This is a display rule chosen here, not a backend verdict. Tick
  "Show all transactions" to see everything, or filter by one risk level.
- The 7/30/90-day chart ranges end at the latest date in the filtered data, not today.
  Dates are shown in IST.
- "Online" reflects the browser's network connection, not server health.
- Header search matches transaction and account IDs. It cannot search cases, because the
  contract has no case-list endpoint.
- Trace Transaction shows a "not connected" message until you set `TRACE_SUPPORTED = true`
  in `config.js` and your network page reads `location.state`.

## Proposed API additions (not implemented, not assumed)
- `GET /api/datasets` – list datasets (today the last ID is remembered in the browser).
- `GET /api/datasets/:datasetId` returning a not-yet-analysed status; the contract lists
  only PROCESSING, COMPLETED and FAILED.
- `GET /api/cases` – needed for case search.
- A transaction type field and a transaction-level flag, if you want those screenshot features.
- An `investigatorId` in the login response or JWT, so it need not be saved at login.
