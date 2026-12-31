# Phase 3 setup

1. Commit or back up your current work.
2. In the repository root, delete the backend files that were committed to the wrong place:

       git rm -r server.js API_IMPLEMENTATION_PLAN.md scripts tests src/app.js src/config src/controllers src/database src/middleware src/repositories src/routes src/services src/utils src/validators

3. Copy everything in this zip into the repository root and replace existing files.
   This adds `backend/` and restores the frontend's package.json, lock file, .env.example, .gitignore and README.md.
4. If you have a root `.env` with DATABASE_URL and JWT_SECRET, move those lines to `backend/.env`.
   Otherwise copy `backend/.env.example` to `backend/.env` and fill it in.
5. Backend:

       cd backend
       npm install
       npm run migrate
       npm test
       npm run dev

6. Frontend, from the repository root: `npm install`, then `npm run dev`.
   It still uses sample data (VITE_USE_MOCK defaults to true). Keep it so: most APIs are not built yet.
