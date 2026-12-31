# DigiTrace

Three parts, each run in its own terminal:

| Folder | What it is | Address |
|---|---|---|
| `frontend/` | React website | http://localhost:5173 |
| `backend/` | Node API | http://localhost:5000/api |
| `python-service/` | Analysis, rules and PDF reports | http://127.0.0.1:8000 |

## You need
Node 20.19+ (22 recommended), Python 3.10+, PostgreSQL 14+.

## First-time setup

1. Create an empty database called `digitrace` (in pgAdmin: right-click Databases > Create).

2. Make one long secret (run twice: one for JWT, one for the internal secret):

       node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

3. **Backend**

       cd backend
       npm install
       copy .env.example .env      (Mac/Linux: cp .env.example .env)

   In `.env` set `DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/digitrace`,
   `JWT_SECRET` and `INTERNAL_SERVICE_SECRET`. Then:

       npm run migrate
       npm run create-investigator     (use ID INV001 to be able to edit fraud rules)
       npm run dev

4. **Python service** (new terminal)

       cd python-service
       python -m venv .venv
       .venv\Scripts\activate          (Mac/Linux: source .venv/bin/activate)
       pip install -r requirements.txt
       copy .env.example .env

   Set `INTERNAL_SERVICE_SECRET` to the same value as the backend. Then:

       python -m app.main

   The first start trains a demo model on made-up data.

5. **Frontend** (new terminal)

       cd frontend
       npm install
       copy .env.example .env
       npm run dev

Open http://localhost:5173, register a user, or log in as your investigator.
`samples/phase10_sample.csv` can be uploaded on Transaction Analysis.

## Tests
`backend`: set `TEST_DATABASE_URL` to a separate empty database, then `npm test`.
`python-service`: `pip install -r requirements-dev.txt`, then `python -m pytest`.

## Limits
- The demo model is trained on made-up data. Its flags are not reliable for real accounts.
- Model retraining, approval and drift checks are not connected. The monitoring page only shows the model in use.
- `_not-connected/` holds extra backend modules (account search, global search and export, audit viewer,
  analytics, live updates). No page uses them and the server does not load them.
- Forgot password and two-factor login are not built.
