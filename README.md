# DigiTrace – Investigation Cases module

A React module that renders inside your existing Investigator Dashboard.
It adds no packages (only React) and does not include a sidebar, header or footer.

## Install

**1.** Copy `src/investigation-cases/` into your project's `src/`.

**2.** Connect your existing login, once, near your app's start-up:

```js
import { configureCasesApi } from './investigation-cases';

configureCasesApi({
  baseUrl: '',                        // your API origin, or '' with a dev proxy
  getToken: () => auth.getToken(),    // use YOUR auth session
  onUnauthorized: () => auth.logout(),
});
```

`auth` is a placeholder for whatever your project already uses.

**3.** Add the route inside your dashboard layout (React Router v6 example):

```jsx
import { useNavigate } from 'react-router-dom';
import InvestigationCases from './investigation-cases';

function InvestigationCasesRoute() {
  const navigate = useNavigate();
  return <InvestigationCases onNavigateDashboard={() => navigate('/investigator/dashboard')} />;
}

// inside <Routes>, under your investigator-only dashboard layout:
<Route path="cases" element={<InvestigationCasesRoute />} />
```

Put it behind your existing investigator role guard.

**4.** Point the sidebar's "Investigation Cases" item at that route.

## Notifications
Keep using your existing bell. If it does not already poll, use
`useCaseNotifications()` (returns `notifications`, `unreadCount`, `markRead`).
It returns all notifications: the contract has no type field to filter by.

## What works with API Contract v1

| Feature | State |
|---|---|
| Create case | Works (`POST /api/cases`) |
| Open a case by exact Case ID, history | Works (`GET /api/cases/:caseId`) |
| Close / reopen with remark | Works (`PATCH /api/cases/:caseId`) |
| PDF view and download | Works (`GET /api/cases/:caseId/report`) |
| Active Cases card | Works (`openCases` from `GET /api/dashboard`) |
| Other three cards | Show "—" until the backend supports them |
| Full case table, account search, risk and date filters | Need `GET /api/cases` |
| Account reference, category, risk, transaction count, assignee | Show "—" until returned by the API |

After the backend adds an endpoint, switch it on in `config.js`.

## Differences from the screenshot
- Statuses are OPEN and CLOSED only. "Active", "Under Review" and "Monitoring" are not in the contract.
- No percentage trends, because there is no historical data. The wave lines are decoration only.
- "Close Case / Reopen Case" button added for status management.
- Sidebar, header and footer come from your existing dashboard.
