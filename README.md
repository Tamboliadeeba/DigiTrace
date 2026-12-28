# DigiTrace User and Investigator Dashboards

## Investigator Dashboard
Choose "Investigator login" on the sign-in page. It sends `investigatorId` and expects
`role: "investigator"` back (the contract does not spell out that value).
Cards, charts, activity and networks use **sample data** from `src/investigator/sampleData.js`,
because the contract has no endpoints for them. Live from the API: open cases, new complaints,
high-risk accounts and notifications. Other sidebar pages are placeholders.

## Run
1. Install Node.js 18 or newer.
2. `npm install`
3. `npm run dev`, then open http://localhost:5173

Your backend must be running at `http://localhost:5000/api`
(change `API_BASE` in `src/services/apiConfig.js` if needed).

## Allow the frontend in your Express backend (CORS)
```js
const cors = require('cors');            // npm install cors
app.use(cors({ origin: 'http://localhost:5173' }));
```

## Copy into an existing React project
Copy the `src` folder. If you already have a login page and session code,
replace `Login` in `src/pages/OtherPages.jsx` and `src/services/authService.js`.
The session is read from `localStorage` key `digitrace_session`
as `{ token, role, name }`.

## Files
| Path | What it holds |
|---|---|
| src/App.jsx | Routes, login and role protection |
| src/components/Layout.jsx | Sidebar, header, footer |
| src/components/HeroArt.jsx | Banner illustration |
| src/components/ui.jsx | Icons, cards, rows, badges, loading and error states |
| src/context/NotificationContext.jsx | 10 second polling and mark as read |
| src/pages/UserDashboard.jsx | Dashboard cards |
| src/pages/ComplaintPages.jsx | Submit, list, details, evidence upload |
| src/pages/OtherPages.jsx | Login, help, profile, settings |
| src/pages/NotificationsPage.jsx | Notifications page |
| src/components/NotificationParts.jsx | Banner, counts, filters, rows |
| src/components/HeaderSearch.jsx | Header search over your own complaints |
| src/notifications.css | Notifications page styles |
| src/services/ | API calls |

## Gaps in the API contract (nothing was invented)
- No profile, settings, help or logout endpoints. Logout clears the local session.
- Complaint list has no date or sort order. "Recent" shows the first 3 returned.
- Notifications have no timestamps, titles, categories or complaint IDs, so none are shown
  and a notification cannot open a complaint.
- No mark-all endpoint. "Mark All as Read" sends one PATCH per unread notification.
- No search endpoint. Header search matches complaint ID and title only.
- No account verification field, so the UI says "Secure Session" only.
- Required fields and date format for new complaints are assumed: all five required, `YYYY-MM-DD`.
