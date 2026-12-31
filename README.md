# DigiTrace Backend

Node.js and Express API for DigiTrace. **Phase 01: foundation only.** The only endpoint is the health check.

## Technology
Node.js 20.19+ (ES modules), Express, dotenv, cors, helmet, morgan. Tests use Node's built-in runner.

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
    │   ├── middleware/   404 and error handling
    │   ├── services/     business logic (later)
    │   ├── validators/   input validation (later)
    │   ├── database/     PostgreSQL (Phase 03)
    │   └── utils/        response helpers, AppError
    └── tests/

## Setup and run
From the repository root:

    cd backend
    npm install
    cp .env.example .env     # Windows: copy .env.example .env
    npm run dev              # restarts on file changes
    npm start                # production start
    npm test

For production set `NODE_ENV=production` and `FRONTEND_URL` to the deployed frontend.

The frontend runs separately, from the repository root: `npm install`, then `npm run dev`.

**Keep `VITE_USE_MOCK=true` for now.** Turning it off makes every page call endpoints that are not built yet.

## Health check
`GET http://localhost:5000/api/health` (public)

    { "success": true, "message": "DigiTrace backend is running",
      "data": { "application": "DigiTrace", "status": "running",
                "environment": "development", "timestamp": "2026-12-31T00:00:00.000Z" } }

See `API_IMPLEMENTATION_PLAN.md` for all endpoints and open decisions.
