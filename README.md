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
