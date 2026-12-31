# Phase 17: Investigator audit logs and activity monitoring (backend)

**Status: module only, not integrated.** Written from the specification; the repository, schema and API Contract were not reviewed. No frontend code.

## Connect
1. Copy `backend/audit`. Run `backend/migrations/017_audit_logs.sql` after checking no audit table exists.
2. In your app, before all routes: `app.use(requestId); app.use(auditFailures(pool));`
3. Mount:

       app.use('/api/investigator/audit-logs',
         createAuditRouter({ express, pool, guards: [authenticate, requireInvestigator], canReadAll }));

   `canReadAll(user)` returns `true` only for investigators allowed to see everyone's records.
4. Add `auditRoute` to each route you want tracked, **before** authentication:

       router.post('/cases', auditRoute(pool, 'case.created', { resourceType: 'case' }), authenticate, createCase);

   For login, pass `actor: (req, res) => ({ investigatorId: res.locals.userId, investigatorName: res.locals.userName })` and set those in your handler. Use it only on the investigator login.
5. For critical changes use `withAudit(pool, req, event, async (client) => ...)`; run all queries on `client`, and keep `auditRoute` off other steps of the same operation.
6. Jobs and configuration changes: `systemEvent(pool, 'system.job_failed', { job })`.
7. If you use the Phase 16 export module, replace its `audit` option:

       audit: (e) => recordSafe(pool, { ...e, status: e.eventStatus === 'success' ? 'SUCCESS' : 'FAILED', investigatorId: e.actorId })

   With this, a failed audit write no longer blocks the export. Use `record` instead of `recordSafe` to keep that protection.

**Nothing is logged until these calls are added.** Event names are in `audit/events.cjs`.

## API (read-only)
| Endpoint | Returns |
|---|---|
| `GET /api/investigator/audit-logs` | `data: { logs, pagination: { page, limit, total, totalPages } }` |
| `GET /api/investigator/audit-logs/statistics` | `data: { totalEvents, successful, failed, blocked, recentAuthenticationEvents }` |
| `GET /api/investigator/audit-logs/:id` | one record with `metadata` |

Log fields: `id, investigatorId, investigatorName, action, category, description, resourceType, resourceId, status, ipAddress, requestId, timestamp`.
Filters (list and statistics): `investigator` (id or exact name), `category` (AUTHENTICATION, CASES, COMPLAINTS, EVIDENCE, SETTINGS, SYSTEM), `status` (SUCCESS, FAILED, BLOCKED), `resourceType`, `startDate`, `endDate` (Asia/Kolkata days), `q`. List only in effect: `page`, `limit` (max 100), `sort` (asc, desc).
`recentAuthenticationEvents` covers the last 24 hours.

## Behaviour and limits
- Status from HTTP code: 401/403 BLOCKED, other 4xx/5xx FAILED, otherwise SUCCESS.
- `auditRoute` writes after the response, so it is not in the business transaction. Use `withAudit` where that matters.
- If the database is down, events go to stderr only; collect your server logs.
- Triggers block update, delete and truncate; the table owner can disable them.
- Behind a proxy, set Express `trust proxy` or the IP address will be the proxy's.
- Keyword search is substring matching; not load-tested.
- Repeated failed requests each create a record. Add rate limiting on login.

## Tests
    psql "$TEST_DATABASE_URL" -f backend/migrations/017_audit_logs.sql   # empty scratch database
    node --test backend/tests/audit.test.cjs
Not tested: your app, real Express routing, the `pg` driver, your login and existing modules.
