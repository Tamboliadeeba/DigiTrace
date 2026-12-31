# Phase 16: investigator search, filtering and export

**Status: module only, not integrated.** Written from the specification; the repository, schema and API Contract were not reviewed. All table and column names are assumed: edit `backend/search/config.cjs`, set `access` to `'all'` or `'own'`, and set missing fields to `null`.

## Connect
Run `backend/migrations/016_export_audit.sql` (skip if you use your own audit service). `016_search_indexes.sql` is optional.

    import { createSearchRouter } from './search/routes.cjs';
    import { createExportAudit } from './search/exportAudit.cjs';
    app.use('/api/investigator', createSearchRouter({ express, pool, config,
      guards: [authenticate, requireInvestigator], // add your rate limiter if you have one
      audit: createExportAudit(pool) }));

This module does not need any other ZIP. Export audit entries go to `export_audit_logs`.

Your frontend calls these endpoints with the investigator's JWT. Read the export response as a file (blob), not JSON.

## API
- `GET /api/investigator/search`: `q` (2-100 characters), `type`, `status`, `severity`, `riskLevel`, `datasetId`, `caseId`, `createdBy`, `assignee`, `startDate`, `endDate`, `page`, `limit` (max 100). Needs `q` or a specific `type`.
- `GET /api/investigator/search/filters`: filters each type supports.
- `POST /api/investigator/export`: `{ "type": "case", "format": "csv" | "json", "filters": {}, "ids": [] }`.
- Errors: 400, 401/403 (your guards), 404 (an id missing or not permitted), 413 (over `maxExportRows`), 500.

Response: `{ success, data: { results, pagination: { page, limit, total, totalPages } } }`.

## Records
Search: complaints, cases, alerts, datasets, accounts (latest assessment), transactions. Export: all of these except transactions, plus investigation history. Searchable fields are the `search` lists in `config.cjs`. PDF stays with your existing report module.
With filters and `type=all`, only types supporting every filter are searched.

## Export design
Files are generated in the request and returned directly. Nothing is stored, so there are no status or download endpoints and nothing to expire. Add the export to your API contract.
CSV: UTF-8 with BOM, CRLF, all cells quoted, formula-like cells prefixed with `'`. JSON: `exportedAt, recordType, filters, count, records`. Timestamps are UTC.
Exports contain full account identifiers; decide whether they should be masked.

## Access
With `'own'`: cases, history, alerts and datasets by owner column; accounts and transactions by dataset owner; complaints remain visible to all investigators.

## Limits
- Substring search (`ILIKE`), no relevance ranking. Columns cast to text do not use ordinary indexes.
- The optional trigram indexes cover transaction fields; very short queries benefit little.
- Date filters are calendar days in Asia/Kolkata.

## Tests
    TEST_DATABASE_URL=postgresql://user@localhost/empty_scratch_db node --test backend/tests/search.test.cjs
Not tested: Express, the `pg` driver, your login and rate limits, your frontend, your existing modules.
