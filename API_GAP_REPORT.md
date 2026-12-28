# Settings: API gap report

API Contract Draft v1 has **no** endpoint for any Settings feature. Everything below is a
**proposal**. Add it to the contract first, build it in Node, then set the matching flag in
`src/features/settings/config.js`.

All endpoints: `Authorization: Bearer <token>`, investigator role, errors as `{ "error": "..." }`,
401 not logged in, 403 wrong role. The investigator is identified **only from the JWT**, never
from a request field. A wrong current password or code must return **400**, not 401, because
the frontend treats 401 as an expired session.

| Flag | Method and path | Request | Success (200) |
|---|---|---|---|
| account | GET /api/settings/account | – | `{ displayName, email, timeZone, dateFormat, language }` |
| account | PUT /api/settings/account | same fields | same fields |
| notifications | GET /api/settings/notifications | – | `{ preferences: { highRisk, suspicious, caseAssigned, investigation, report, system }, mandatory: ["highRisk"] }` |
| notifications | PUT /api/settings/notifications | `{ preferences }` | as GET |
| dashboard | GET /api/settings/dashboard | – | `{ defaultView, analyticsDisplay, rowsPerPage, dateRange }` |
| dashboard | PUT /api/settings/dashboard | same fields | same fields |
| reset | POST /api/settings/reset | – | `{ success: true }` |
| security | GET /api/settings/security | – | `{ twoFactorEnabled, loginVerification }` |
| loginVerification | PUT /api/settings/login-verification | `{ enabled }` | `{ enabled }` |
| password | PUT /api/auth/password | `{ currentPassword, newPassword }` | `{ success: true }` |
| twoFactor | POST /api/auth/2fa/setup | – | `{ secret }` |
| twoFactor | POST /api/auth/2fa/verify | `{ code }` | `{ enabled: true }` |
| twoFactor | POST /api/auth/2fa/disable | `{ code, password }` | `{ enabled: false }` |
| sessions | GET /api/auth/sessions | – | `{ sessions: [{ id, device, ip, lastActiveAt, current }] }` |
| sessions | DELETE /api/auth/sessions/:id | – | `{ success: true }`; 404 if not the caller's |
| loginHistory | GET /api/auth/login-history | – | `{ entries: [{ at, device, ip, success }] }` |

Allowed values: see `src/features/shared/preferences.js`.

## Backend requirements
- Validate every field again on the server. Enforce the password rules there too.
- Hash passwords; never log or return them. Rate-limit password and 2FA attempts.
- 2FA and login verification need the **login** flow (`POST /api/auth/login`) changed to ask
  for the code. Do not turn these flags on until it does.
- Session listing and revocation need server-side session records; a plain stateless JWT
  cannot be revoked. Never return tokens in the session list.
- `system` and any `mandatory` categories cannot be disabled, whatever the request says.
- Notification preferences only work if the server applies them when creating notifications.
- Record password, 2FA and session changes in your audit log.
