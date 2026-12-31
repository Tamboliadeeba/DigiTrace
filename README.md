# DigiTrace Backend

Node.js and Express API for DigiTrace. **Phases 01-02:** foundation and authentication. Endpoints: health, register and login.

## Technology
Node.js 20.19+ (ES modules), Express, dotenv, cors, helmet, morgan, PostgreSQL (pg), bcryptjs, jsonwebtoken, express-rate-limit. Tests use Node's built-in runner.

## Architecture
`server.js` starts the server. `src/app.js` builds the Express app. A request goes through
security headers, CORS, logging, body parsing, routes, then the 404 and error handlers.
New features follow: route → middleware/validator → controller → service → database.

    backend/
    ├── server.js
    ├── src/
    │   ├── app.js
    │   ├── config/       environment loading and validation
    │   ├── controllers/  request handlers
    │   ├── routes/       URL mapping
    │   ├── middleware/   404, errors, authentication, roles
    │   ├── services/     business logic
    │   ├── validators/   input validation
    │   ├── database/     pool, migration runner, migrations/
    │   ├── repositories/ SQL queries
    │   └── utils/        response helpers, AppError
    ├── scripts/          migrate, create-investigator
    └── tests/

## Setup
Needs Node.js 20.19+ and PostgreSQL 12+.

1. Create two databases (in `psql` as an administrator; choose your own password):

       CREATE ROLE digitrace LOGIN PASSWORD 'choose-a-password';
       CREATE DATABASE digitrace OWNER digitrace;
       CREATE DATABASE digitrace_test OWNER digitrace;

2. Install and configure:

       cd backend
       npm install
       cp .env.example .env     # Windows: copy .env.example .env

3. Fill in `.env`, then create the tables and an investigator:

       npm run migrate
       npm run create-investigator
       npm run dev              # or: npm start

### Environment
| Variable | Meaning |
|---|---|
| DATABASE_URL | Required. URL-encode special characters in the password (`@` is `%40`) |
| JWT_SECRET | Required, 32+ random characters. Changing it logs everyone out |
| JWT_EXPIRES_IN | Token lifetime such as `30m`, `12h`, `1d` (default) |
| FRONTEND_URL, PORT, NODE_ENV, API_PREFIX | As in `.env.example` |
| TEST_DATABASE_URL | Database for tests |

## Authentication
| Endpoint | Body | Success |
|---|---|---|
| POST /api/auth/register | `{name,email,password}` | 201 `{userId}` |
| POST /api/auth/login (user) | `{email,password}` | 200 `{token,role,name}` |
| POST /api/auth/login (investigator) | `{investigatorId,password}` | 200 `{token,role,name}` |

- Registration only creates users. Extra fields such as `role` are ignored.
- Emails are stored in lowercase, investigator IDs in uppercase.
- Passwords: 8-72 characters with a letter and a number, stored as bcrypt hashes (cost 12).
- Login is blocked for 15 minutes after 10 failures from one address. The count is kept in memory.
  Behind a reverse proxy, Express `trust proxy` must be configured or all clients share one limit.
- Tokens are HS256 JWTs carrying the account ID (`sub`), `role`, `iat` and `exp`. They cannot be
  revoked before they expire, and logout only removes the token from the browser.

### Protecting a route
    router.get('/cases', requireAuth(config), requireRole('investigator'), handler);

`requireAuth` returns 401 for a missing, invalid or expired token and sets `req.user = { id, role }`.
`requireRole` returns 403 for the wrong role. Both are in `src/middleware/authMiddleware.js`.

### Investigator accounts
`npm run create-investigator` asks for ID, name and password. The password is hidden at the prompt
and is never a command argument. There is no HTTP route for this. Run it on a trusted machine that
can reach the database.

## Migrations
`npm run migrate` applies new files from `src/database/migrations/` once. Add `002_*.sql` for later
changes; never edit an applied file. Nothing is dropped.

## Errors
    { "success": false, "message": "text", "error": "text", "code": "CODE" }

`error` is text, as the API Contract and frontend require.

## Tests
    npm test

Database tests run only when `TEST_DATABASE_URL` is set (otherwise they are **skipped**). They work in a
temporary schema and remove only that.

## Frontend
From the repository root: `npm install`, `npm run dev`. To use this backend for login and
registration, set `VITE_USE_MOCK=false` in the root `.env`. Pages after login will show
"Route not found" until their endpoints are built, so switch back to `true` to see the full demo.

## Health check
`GET http://localhost:5000/api/health` (public)

    { "success": true, "message": "DigiTrace backend is running",
      "data": { "application": "DigiTrace", "status": "running",
                "environment": "development", "timestamp": "2026-12-31T00:00:00.000Z" } }

See `API_IMPLEMENTATION_PLAN.md` for all endpoints and open decisions.

## Database schema (Phase 03)

    npm run migrate        # apply new migrations (back up first on a database you care about)
    npm run migrate:down   # undo the newest one; refuses if its tables hold data
    npm test               # needs TEST_DATABASE_URL pointing to a separate database

Tables are described in `DATABASE_SCHEMA.md`. Never edit a migration that has been applied; add a new one.

## Complaint API (Phase 04)

Log in as a user (`POST /api/auth/login`), then send the token.

    curl -X POST http://localhost:5000/api/complaints \
      -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
      -d '{"title":"UPI fraud","description":"Fraud call, money sent","amount":50000,"incidentDate":"2026-12-20"}'

    curl http://localhost:5000/api/complaints -H "Authorization: Bearer $TOKEN"
    curl http://localhost:5000/api/complaints/CMP001 -H "Authorization: Bearer $TOKEN"

Validation rules and responses are in `API_IMPLEMENTATION_PLAN.md`, section 9. `npm test` includes `tests/complaints.test.js` (needs `TEST_DATABASE_URL`).
If you change the dropdown lists in `src/pages/user/Complaints.jsx`, update `src/validators/complaint.js` too.
