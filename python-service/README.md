# DigiTrace analysis service (Phase 08)

An internal FastAPI service. It turns validated transactions into preliminary summaries. It does **no risk scoring**.

    Browser -> Node API -> PostgreSQL
                  |
                  +-- POST /internal/analyze --> this service (pandas, NumPy)

- `app/routes` checks the secret and request size.
- `app/utils/validators.py` checks the records.
- `app/services/transaction_processor.py` calculates the summaries. Phase 09 adds scoring here.

## Setup and run

Python 3.11 or newer, from `backend/python-service`:

    python -m venv .venv
    source .venv/bin/activate        # Windows: .venv\Scripts\activate
    pip install -r requirements-dev.txt
    cp .env.example .env             # Windows: copy .env.example .env
    python -c "import secrets; print(secrets.token_hex(48))"

Put that value in `INTERNAL_SERVICE_SECRET` in both `python-service/.env` and `backend/.env`. Then:

    python -m app.main               # http://127.0.0.1:8000
    python -m unittest -v

## Variables

| Variable | Where | Meaning |
|---|---|---|
| INTERNAL_SERVICE_SECRET | both | Required here, 32+ characters |
| HOST, PORT, MAX_BODY_BYTES | here | Default 127.0.0.1, 8000, 100 MB |
| PYTHON_SERVICE_URL | backend | Such as `http://127.0.0.1:8000` |
| PYTHON_SERVICE_TIMEOUT_MS | backend | Default 60000, at most 300000 |

## POST /internal/analyze

Header `X-Internal-Secret`. Never expose this service to the internet. If Node runs on another machine, use a private network and HTTPS.

Request:

    {"datasetId":"DS001","transactions":[{"transaction_id":"TXN124","from_account":"ACC_A",
      "to_account":"ACC_B","amount":20000,"timestamp":"2026-12-20T10:35:00+05:30"}]}

Response (shortened):

    {"datasetId":"DS001","analysisType":"PRELIMINARY",
     "summary":{"totalTransactions":1,"totalAmount":20000,"averageAmount":20000,"maxAmount":20000,"minAmount":20000,
       "uniqueSourceAccounts":1,"uniqueDestinationAccounts":1,"uniqueAccounts":2,
       "firstTransactionAt":"...","lastTransactionAt":"...","activeDays":1,"transactionsPerActiveDay":1.0},
     "activity":{"timeZone":"Asia/Kolkata","byDay":[{"date":"2026-12-20","count":1,"amount":20000}],"byHour":[0,"... 24 counts"]},
     "accounts":[{"accountId":"ACC_A","riskScore":null,"riskLevel":null,"reasons":[],
       "summary":{"transactionCount":1,"incomingCount":0,"outgoingCount":1,"totalIn":0,"totalOut":20000,"totalVolume":20000,
         "uniqueCounterparties":1,"firstTransactionAt":"...","lastTransactionAt":"...","activeDays":1,"transactionsPerActiveDay":1.0}}]}

Errors are `{"error":"..."}`: 400 invalid data, 401 wrong secret, 413 too large, 500 analysis failed.

Days and hours use India time. Timestamps are returned in UTC. An account's transfer to itself counts as one transaction.
