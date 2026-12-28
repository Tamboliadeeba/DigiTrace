# DigiTrace: landing page and User Login (React + Vite)

Needs Node.js 18 or newer.

    npm install
    npm run dev

- Landing page: http://localhost:5173/
- User Login: http://localhost:5173/user

Login calls POST /api/auth/login on http://localhost:5000 (change with VITE_API_URL in .env).
The backend must allow CORS from http://localhost:5173.

Not included: backend, user dashboard, registration page. Routes are in src/routes.js.
Wrap protected pages in RequireUser and make protected calls with authRequest.

## My Complaints: http://localhost:5173/user/complaints (log in first)

Missing from API contract v1, so not shown or filtered: fraud category and submission date.
The table shows the complaint title and incident date instead.
listComplaints calls the detail endpoint once per complaint; adding incidentDate and
transactionId to GET /api/complaints would remove those extra calls.

## Help & Support: http://localhost:5173/user/help
Set VITE_SUPPORT_EMAIL in .env to show a support email.
Backend needed: API contract v1 has no support-request endpoint, so the form sends nothing.

## User Profile: http://localhost:5173/user/profile
API contract v1 has no profile, password, 2FA or login-activity endpoints. Those fields show "Not available" and nothing is saved.

## Network Visualization: http://localhost:5173/investigator/network
Includes a temporary investigator sign-in. Enter a dataset ID or upload a CSV (contract v1 has no dataset list).

## Risk Assessment: http://localhost:5173/investigator/risk
Contract v1 has no factor scores or assessment dates, so none are shown.
