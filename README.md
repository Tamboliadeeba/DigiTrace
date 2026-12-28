# DigiTrace: Investigator Profile (with Reports and Mule Detection)

## See it first (needs only Node)
    node mock-server/server.js
- http://localhost:5000 : what works with your **current** API (SAMPLE sign-in).
- http://localhost:5000/?proposed=1 : how it behaves once the proposed endpoints exist
  (sample current password: `Demo@1234`).

## Add to your project
1. Copy the folders in `frontend/src/features/` into `src/features/`.
   The profile page reuses code in `mule-detection/`, which gained new icons, so replace that
   folder too, **but keep your edited `mule-detection/config.js`**.
2. Add the route inside your investigator-only guard:

       import InvestigatorProfileRoute from './features/investigator-profile/InvestigatorProfileRoute';
       <Route path="/investigator/profile" element={<InvestigatorProfileRoute />} />

3. If you already have a sidebar and header, pass `showSidebar={false} showHeader={false}`.

## What Draft v1 supports
| Feature | Source | Status |
|---|---|---|
| Name | login response `name` | Works |
| Investigator ID, role, sign-in time | JWT claims, if present | Depends on your token |
| Notifications | `GET/PATCH /api/notifications` | Works |
| Open cases (portal) | `GET /api/dashboard` | Works; contract does not say it is per investigator |
| Profile details, verification, 2FA | none | "Not available" |
| Assigned / completed / active cases | none | "Not available" |
| Edit profile, change password | none | Form opens, save is disabled |
| Login activity | none | Explains it is unavailable |
| Profile image upload | none | Fallback initials |

## Proposed extension (NOT in the contract)
All require an investigator JWT. The server must identify the investigator from the token only.
Errors use `{ "error": "message" }`; 401 and 403 as elsewhere.

`GET /api/investigator/me` returns 200:

    { "investigatorId", "fullName", "email", "mobile", "department", "designation",
      "employeeId", "officeLocation", "joinedAt", "verified", "twoFactorEnabled",
      "passwordChangedAt", "lastLoginAt", "avatarUrl",
      "stats": { "assignedCases", "completedCases", "activeInvestigations" } }

`PATCH /api/investigator/me` accepts only `{ "fullName", "mobile", "officeLocation" }`; returns the profile.

`POST /api/investigator/me/password` accepts `{ "currentPassword", "newPassword" }`;
200 `{ "changed": true }`, 400 wrong current or weak password. Do not use 401 for a wrong current
password: the frontend treats 401 as an expired session and signs out. Rate-limit it and never log it.

`GET /api/investigator/me/login-activity` returns `{ "activity": [ { "at", "device", "success" } ] }`.

To connect: agree these in the contract, build them, then set the paths in
`investigator-profile/config.js` (without the `/api` prefix).
