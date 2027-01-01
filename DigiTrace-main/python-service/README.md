# DigiTrace analysis service (Phases 08-09)

An internal FastAPI service. It summarises validated transactions and scores accounts for unusual behaviour. A score is **not proof of fraud**.

    Browser -> Node API -> PostgreSQL
                  |
                  +-- POST /internal/analyze --> this service (pandas, NumPy)

- `app/routes` checks the secret and request size.
- `app/utils/validators.py` checks the records.
- `app/services/transaction_processor.py` calculates the summaries. `app/ml` holds features, the model and reasons; `app/services/rules.py` holds the fixed checks.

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
     "accounts":[{"accountId":"ACC_A","riskScore":null,"riskLevel":null,"reasons":[],"ruleFindings":[],"features":{},
       "summary":{"transactionCount":1,"incomingCount":0,"outgoingCount":1,"totalIn":0,"totalOut":20000,"totalVolume":20000,
         "uniqueCounterparties":1,"firstTransactionAt":"...","lastTransactionAt":"...","activeDays":1,"transactionsPerActiveDay":1.0}}]}

Errors are `{"error":"..."}`: 400 invalid data, 401 wrong secret, 413 too large, 500 analysis failed.

Days and hours use India time. Timestamps are returned in UTC. An account's transfer to itself counts as one transaction.

## Model

Train once, then restart the service:

    python -m app.ml.train --version v1 --synthetic            # demonstration
    python -m app.ml.train --version v2 --input past.csv       # your own transaction history
    python -m unittest -v

Without a model the service still returns summaries and rule findings, with null scores.

**Algorithm:** Isolation Forest (200 trees, fixed seed). It needs no labels and can score new datasets from a saved model. Local Outlier Factor was not chosen because it depends on feature scaling and distances. Trees need no scaling; large counts and amounts are log-compressed.

**Features:** listed with their purpose in `app/ml/features.py`. Spike features use earlier transactions or days only; other features describe the whole dataset. Missing history counts as no change. Inactive days are not part of day averages.

**Score:** the forest's anomaly value is mapped with fixed points from the training data: median 20, 90th percentile 40, 98th percentile 70, beyond the training maximum 100. So about 10% of data like the training data is flagged, whether or not fraud is present. LOW 0-39, MEDIUM 40-69, HIGH 70-100. Accounts with one transaction are not scored.

**Reasons:** values above the training 95th percentile, for scores of 40 or more. They are not the forest's internal calculation.

**Rules** (never change the score): RAPID_PASS_THROUGH (80% sent on within an hour, at least Rs 10,000), RAPID_SPLIT (3 receivers in 10 minutes), COLLECT_AND_FORWARD (10 senders, half sent on quickly), HIGH_VELOCITY (10 transactions in an hour). These thresholds are starting values.

**Versions:** saved as `models/<version>.joblib` with a `.json` description. A version cannot be overwritten. The newest is used unless `MODEL_VERSION` is set. Only load model files you created, because they can run code. Retrain after upgrading scikit-learn.

**Future labels:** `train` and `evaluate` in `app/ml/train.py` are where labelled data would be added.

## Measured results (synthetic data only)

Trained on seed 1, checked on seeds 3 to 6 (636 accounts, 20 planted mules each):

| Measure | Result |
|---|---|
| Recall at score 40 or more | 1.00 |
| Precision at score 40 or more | 0.28 to 0.32 |
| Mules among HIGH accounts | 2 of 18, 4 of 18, 8 of 20, 3 of 17 |
| Ordinary merchants flagged | all 15 |
| Rules (any finding) | 20 of 20 mules, 21 accounts flagged |

The rules look for the same patterns the generator plants, so their result proves little. None of this measures real-world performance.
