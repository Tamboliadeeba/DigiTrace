# DigiTrace Help & Support

Copy `backend/support` into your backend and `frontend/src/features/support` into your frontend.

## Backend
    npm install express pg
    psql "$DATABASE_URL" -f backend/support/schema.sql

    const { Pool } = require('pg');
    const supportRouter = require('./support/routes');
    app.use('/api/support', supportRouter({
      pool: new Pool({ connectionString: process.env.DATABASE_URL }),
      requireAuth: yourExistingAuthMiddleware, // sets req.user = { id, role }
      staffRoles: ['SUPPORT', 'ADMIN'],        // use your real role names
    }));

These files use CommonJS. With `"type": "module"`, rename them to `.cjs`.
If you use cookie sessions, apply your existing CSRF protection to these routes.

## Frontend
    import { configureSupport } from './features/support/api';
    import { HelpSupportPage, MySupportRequests, SupportDesk } from './features/support/SupportPages';

    configureSupport({ getHeaders: () => ({ Authorization: `Bearer ${yourToken()}` }) });

Render the three pages from your dashboard navigation, replacing the old support form with
`HelpSupportPage`. Show `SupportDesk` only to staff (the server also enforces this).
In development, proxy `/api/support` to the backend in vite.config.js.

## Test (use a test database)
    TEST_DATABASE_URL=postgres://... node --test backend/support/support.test.js

## Not included
Email notifications: no inbox or mail service has been verified, so nothing is sent and no
delivery is claimed. The staff list shows the newest 200 matches.
