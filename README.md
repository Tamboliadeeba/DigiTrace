# DigiTrace (frontend)

## Run it
    npm install
    npm run dev          # http://localhost:5173

Needs Node.js 20.19 or newer (22 recommended).

It starts with built-in sample data, so no backend is needed.

| Login | Value |
|---|---|
| User | asha@example.com / password123 |
| Investigator | INV001 / password123 |

To erase the sample data, run `localStorage.clear()` in the browser console.

## Connect your backend
Copy `.env.example` to `.env`, set `VITE_USE_MOCK=false` and `VITE_API_URL`, then restart.
Read `BACKEND_NOTES.md` first.

## Folders
- `src/App.jsx` – every page route
- `src/pages` – pages (`user/`, `investigator/`)
- `src/components` – layout, shared UI, charts
- `src/api/index.js` – every backend call
- `src/api/mock.js` – sample backend (not used when `VITE_USE_MOCK=false`)
- `src/styles/app.css` – all styles

When you deploy, the host must serve `index.html` for every path.
