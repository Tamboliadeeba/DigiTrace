# Phase 10: Account Relationship Analysis and Network Graph

> Built without access to the DigiTrace repository. Everything here was tested
> in isolation with stand-in auth and tables. Do the integration steps below,
> then check it against your real project.

## Integration (4 edits)

1. Copy `python-service/graph_analysis/` into your Python service and
   `backend/src/graph/` into your backend. Merge `requirements-graph.txt`
   into your existing requirements (do not replace the file).

2. In your FastAPI app (use your existing internal-auth dependency):

   ```python
   from fastapi import Depends
   from graph_analysis import router as graph_router

   app.include_router(graph_router, dependencies=[Depends(YOUR_INTERNAL_AUTH)])
   ```

3. In your Express app:

   ```js
   const graph = require('./graph/index.cjs');
   // If your backend uses ES modules: import graph from './graph/index.cjs';

   const service = graph.createGraphService({
     repository: graph.createGraphRepository(pool),     // your pg Pool
     pythonUrl: process.env.PYTHON_SERVICE_URL,          // your existing setting
     internalHeaders: { /* what Node already sends to Python */ },
   });
   app.use('/api/datasets', graph.createGraphRouter({
     service,
     authenticate: yourJwtMiddleware,        // must set req.user
     requireInvestigator: yourRoleMiddleware,
   }));
   ```

4. Edit `SCHEMA` at the top of `graph.repository.cjs` to match your tables.
   The assumed names are:

   | Table | Columns |
   |---|---|
   | datasets | dataset_id, status (`COMPLETED` when analysed) |
   | transactions | dataset_id, transaction_id, from_account, to_account, amount, timestamp (TIMESTAMPTZ) |
   | account_results | dataset_id, account_id, risk_score, risk_level |

   If you keep transactions as CSV files, or have no column for one of these,
   rewrite that one function in the repository. Python needs no change.

Requires Node 18+.

## Architecture and data flow

Browser -> `GET /api/datasets/:datasetId/graph` (JWT, investigator) -> Node loads
transactions and Phase 09 results from PostgreSQL -> `POST /internal/graph`
(Python, NetworkX + Pandas) -> Node checks node/edge integrity -> JSON.

## Graph construction

- `MultiDiGraph`: one node per account, one edge per transaction
  (`from_account -> to_account`), keyed by transaction ID. Repeated transfers
  are never merged.
- Duplicate transaction IDs, negative or non-numeric amounts, blank accounts and
  timestamps without an offset are rejected.

## API

`GET /api/datasets/:datasetId/graph`. With no parameters you get the whole
graph, up to the limit.

| Optional parameter | Meaning |
|---|---|
| risk | `HIGH` or `HIGH,MEDIUM`; edges need both ends to match |
| accountId | neighbourhood of one account (always shown) |
| depth | 1-3, default 1 (needs accountId) |
| direction | in, out, both (needs accountId) |
| minAmount, maxAmount | transaction amount range |
| limit | max edges, default 5000, max 20000; keeps the most recent |

Errors use `{ "error": "..." }`: 400 bad parameter, 401, 403, 404 dataset or
account not found, 409 not analysed / no results / no transactions, 500.

### Response

```json
{
  "nodes": [{ "id": "ACC_A", "riskLevel": "HIGH", "riskScore": 87,
              "incomingCount": 1, "outgoingCount": 2, "componentId": "C1" }],
  "edges": [{ "id": "TXN124", "source": "ACC_A", "target": "ACC_B",
              "amount": 20000, "timestamp": "2026-12-20T10:35:00+05:30" }],
  "indicators": [], "summary": {}, "meta": {}
}
```
(Nodes carry all the metrics below; only some are shown.)

### Additions to the API contract (add these to the contract document)

The contract's `nodes` and `edges` are unchanged. New: extra node fields,
`indicators`, `summary`, `meta`, the optional parameters, errors 400/409, and
internal `POST /internal/graph` with
`{ datasetId, transactions, accounts, filters }`.

`riskLevel` is `null` if Phase 09 has no result for an account
(`meta.unscoredAccounts` counts them). Nothing is guessed.

## Account metrics (always from the full dataset, never the filtered view)

| Field | Definition |
|---|---|
| incomingConnections / outgoingConnections | unique senders / receivers |
| totalDegree | the two added together |
| uniqueConnections | distinct counterparties (self excluded) |
| incomingCount / outgoingCount | number of transactions |
| totalIn / totalOut / totalVolume | rupee sums |
| degreeCentrality | uniqueConnections / (accounts - 1) |
| betweennessCentrality | NetworkX, unweighted; `null` above 1000 accounts |
| componentId / componentSize | weakly connected group |

`summary`: account and transaction counts, total amount, density, number of
components, largest component. The neighbourhood of an account comes from
`accountId` + `depth`.

## Network indicators vs account risk

**Account risk** is Phase 09's score for one account. **Indicators** are
observations about network shape. They have no score, never change account
risk, block nothing, and are not proof of fraud.

| Type | Rule |
|---|---|
| MULTIPLE_HIGH_RISK_IN_GROUP | connected group has 2+ HIGH accounts |
| HIGH_CONNECTIVITY | counterparties >= 5 and >= 95th percentile |
| CONCENTRATED_ACTIVITY | account sends/receives >= 25% of all money (5+ accounts) |
| HIGH_VOLUME_GROUP | group carries >= 50% of all money (3+ groups) |
| LINKED_TO_MULTIPLE_HIGH_RISK | directly transacts with 2+ HIGH accounts |

Here "anomalous" means Phase 09 `riskLevel = HIGH`. Thresholds are constants at
the top of `indicators.py`; they are starting values, not calibrated ones.

## Database and caching

No migrations, no new tables, no cache. The graph is generated on each request,
so it follows the latest analysis and never duplicates transactions. Every query
is filtered by dataset ID. Add caching only if real datasets prove slow. Check
that `transactions` and `account_results` are indexed on `dataset_id`.

## Access policy

The contract defines no dataset ownership, so any investigator can read any
dataset. Pass `canAccessDataset(user, dataset)` to the service to restrict it.

## Cytoscape.js

The response is not wrapped in `data`. If your page does not already map it:

```js
const elements = [
  ...nodes.map((data) => ({ group: 'nodes', data })),
  ...edges.map((data) => ({ group: 'edges', data })),
];
```

Show direction with `'curve-style': 'bezier'` and `'target-arrow-shape': 'triangle'`
(bezier also separates repeated transfers). Cytoscape needs IDs unique across
nodes and edges, so a transaction ID must not equal an account ID.

## Test results (2026-12-31)

Python 3.13, Node 22, PostgreSQL 16, NetworkX 3.7, pandas 3.0.5, FastAPI 0.170.8,
Express 5.3, Cytoscape 3.35.

- pytest: 21 passed (construction, repeated transfers, metrics, components,
  risk, indicators, filters, bad input, internal route).
- node:test end to end (Express + PostgreSQL + running FastAPI): 7 passed
  (contract shape, dataset separation, fresh results, filters, 400/401/403/404/409,
  Python down, headless Cytoscape load).
- Speed, random data: analysis alone 10k transactions/900 accounts 1.7 s;
  100k/20k accounts 1.5 s. Node -> Python -> Node with 100k: 1.8 s
  (database read not included).

**Not tested:** your real auth, schema, Phase 09 output, existing graph page and
earlier phases.

## Known limitations

- The full dataset is loaded and analysed on every request.
- HIGH_CONNECTIVITY uses a percentile, so large datasets always list some
  accounts; the indicator list is not paginated.
- If most accounts form one group, the group indicators say little.
- Timestamps are returned in IST (+05:30).
- Indicators can name accounts outside a filtered view.

## Run the tests

From the folder where you unzipped (the tests expect this layout):

```bash
# Python
cd python-service
pip install -r requirements-graph.txt pytest httpx uvicorn
python -m pytest -q tests

# End to end: terminal 1
cd backend
python -m uvicorn test_app:app --app-dir tests/graph --port 8765

# terminal 2
cd backend
npm install express pg jsonwebtoken cytoscape
TEST_DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/YOUR_DEV_DB \
PYTHON_URL=http://127.0.0.1:8765 node --test tests/graph/graph.e2e.test.cjs
```

PowerShell: set `$env:TEST_DATABASE_URL` and `$env:PYTHON_URL` first, then run
the `node --test` command. The test creates its own schema and drops only that.
Do the `npm install` in the unzipped folder, not in your project.

## Files

All new; no existing file is replaced. Modified by you: the FastAPI app, the
Express app, requirements, and the contract document.
