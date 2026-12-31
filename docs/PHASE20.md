# Phase 20: Reliable notifications

## Before copying
- This zip replaces Phase 15 `src/realtime/socket.js` (adds the delivery acknowledgement).
  `server.cjs` and `hooks.js` are the Phase 15 files, unchanged. Do not overwrite local edits.
- Needs `socket.io` 4.5+ and `socket.io-client`.
- Check your existing `notifications` table. This expects `id, recipient_id, message, read, created_at`.
  If names differ, adjust the migration. Fill `recipient_role` for old rows or they will not be listed.

## API contract update (add to the contract first)
- GET /api/notifications?filter=all|unread|read|high|critical&page&limit (same fields as before, plus more)
- GET /unread-count, /preferences, /:id
- PATCH /preferences `{ preferences: { CATEGORY: boolean } }`, /read-all, /:id `{ read }`
- Change "polls every 10 seconds" to "polls every 10 seconds only while the socket is disconnected".

## Wiring
1. `psql "$DATABASE_URL" -f backend/migrations/020_notifications.sql`
2. Remove your old notification routes, then:

       app.use('/api/notifications', notificationRoutes({ pool, auth: [requireLogin], identify, audit, realtime }));
       const start = createWorker({ pool, realtime, investigatorsFor, audit });
       start();

   `identify(req)` returns `{ role, id }` using the same ids as the socket rooms.
   `investigatorsFor(event)` returns permitted investigator ids. Replace `audit` with your Phase 17 logger.
3. In each workflow, inside its transaction:

       await emitEvent(client, { key: `complaint:${id}:status:${status}`, type: 'COMPLAINT_STATUS',
         userId: ownerId, resourceId: id, message: `${id} is now ${status}` });

   Keys must be stable for retries and unique per real event (add a history row id if a status can repeat).
   Types are listed in `events.cjs`. Put no account or credential data in messages.
4. Replace older notification inserts and `notification:new` publishes, including Phase 15
   `generateAlertsLive`, or people get duplicates.
5. Frontend (define `api` outside components):

       <NotificationBell api={api} onViewAll={() => navigate('/notifications')} />
       <NotificationCenter api={api} onOpen={(n) => navigate(routeFor(n))} />

## Delivery behaviour
Events are stored with the business change, then a worker creates one notification per recipient.
Online recipients get a socket event and must acknowledge it. Failures retry with backoff, 5 attempts.
Offline recipients stay PENDING until they reconnect or fetch the list. DELIVERED means one of their
tabs acknowledged it or the list API returned it. Read status is separate.
Delivery is at least once. The browser ignores repeated ids.

## Test
    cd backend && node --test test/notifications.test.cjs
