# What to build in the backend

Build everything in API Contract v1. The pages also use the items below, which are **not in the contract yet**.
Add them to the contract first, then build them. `src/api/mock.js` shows an example of each.

## Extra endpoints
| Endpoint | Used by |
|---|---|
| GET /api/cases → `{ cases: [...] }` | Cases, Reports, Dashboard, Investigator Profile |
| GET /api/me, PATCH /api/me | Profiles, Settings |
| POST /api/me/password `{ currentPassword, newPassword }` | Change Password |
| DELETE /api/complaints/:id/evidence/:evidenceId | Upload Evidence |
| POST /api/support `{ subject, category, complaintId, message }` → `{ ticketId }` | Help & Support |

## Extra fields
| Response or request | Fields |
|---|---|
| POST /api/complaints (request) | category, transactionDate, paymentMethod, bank, recipient |
| Complaint (list and detail) | category, createdAt, incidentDate (list), remark, userName (detail), evidence (list, for counts) |
| Evidence | size, uploadedAt; request may send `description` |
| Case (list and detail) | complaintId, datasetId, accountReference, fraudCategory, riskScore, transactionCount, assignedInvestigator, createdAt; history.remark |
| Notification | title, createdAt, complaintId, severity (HIGH, MEDIUM, INFO) |
| Graph edge | type (UPI, IMPS, NEFT, RTGS), also an optional CSV column |

Missing extra fields show as "—". A missing extra endpoint shows an error on that page only.

## Security the frontend cannot do
- Check the token and role on every request.
- Users may only read their own complaints, evidence and notifications.
- Hash passwords (bcrypt) and limit login attempts.
- Check uploaded file type and size on the server.
- Allow your frontend's address in CORS, including the Authorization header and the PATCH and DELETE methods.

## Not built (needs backend design first)
Forgot password, two-factor login, session management, and applying notification preferences.
The risk score in the sample backend is a simple rule, not the AI/ML model.
