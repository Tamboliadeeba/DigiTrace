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

# Alerts & Notifications page

## Add it (after the steps above)
1. Copy `src/features/alerts-notifications/` into your `src/features/`. It imports from
   `transaction-analysis/`, so keep both folders side by side.
2. If you copied the first version earlier, also replace these changed files:
   `hooks/useNotifications.jsx`, `components/TransactionAnalysisHeader.jsx`,
   `components/TransactionAnalysisHero.jsx` and `optional/InvestigatorShell.jsx`
   (all inside `transaction-analysis/`). Your `config.js` does not need to change.
3. Add a route for your existing Alerts path (`ROUTES.alerts` in config.js):

       <Route path="/notifications" element={<AlertsNotificationsPage onToggleSidebar={yourToggleFn} />} />

4. For one shared poll and badge, wrap your whole investigator layout in `NotificationsProvider`.

## What works with the current contract (`id`, `message`, `read`)
Listing, 10-second polling, total and unread counts, sidebar and bell badges, All and Unread
filters, message search, details popup, Mark as Read, and Mark All as Read (one PATCH per
unread notification).

## What switches on only when the backend sends more (proposed, not in the contract)
| Optional field | Enables |
|---|---|
| `severity`: CRITICAL, HIGH, MEDIUM, INFO | Critical card and filter, priority badges, summary chart. High Priority = CRITICAL + HIGH |
| `type`: HIGH_RISK_ACCOUNT, SUSPICIOUS_NETWORK, UNUSUAL_TRANSACTION, CASE_ASSIGNED, RISK_SCORE_UPDATED | Alert titles, icons, type filter |
| `caseId` | View Case, case ID search |
| `createdAt` (ISO 8601) | Date and time, date filter, newest-first order |
| `status`: ACTIVE, RESOLVED | Resolved filter |

Update the contract document before the backend adds these. No bulk, resolve or filtering
endpoints are called.

Set `CASE_DEEPLINK_SUPPORTED = true` in `alerts-notifications/config.js` once your Cases page
reads `location.state.caseId`. Until then View Case shows the case in a popup with a button
to the Cases page.

As with the first page: the breadcrumb says "Home", red and green in the screenshot became
gold and cyan, and the card graph lines are decoration only.

# Settings page

Copy the whole `src/features/` folder (`settings/`, `shared/` and updated versions of the two
earlier features). Keep your own edited `transaction-analysis/config.js`. Add the route:

    <Route path="/settings" element={<SettingsPage onToggleSidebar={yourToggleFn} />} />

After login, `navigate(defaultViewPath())` (from `shared/preferences.js`) applies the default view.

**Works today (saved on this device, per investigator):** time zone and date format (Transaction
Analysis and Alerts), table rows per page (transaction table and alert list), default date range
(activity chart), analytics display (Transaction Analysis), default view, reset.
Language is English only. Custom default date range is not offered.

**Disabled until the backend exists:** name and email editing, password, 2FA, login
verification, sessions, login history, notification toggles. See `API_GAP_REPORT.md`.

**Colours:** this page uses the palette from the Settings brief, which differs from the other
two pages. To match them instead, delete the colour variables at the top of `settings/styles.css`.
