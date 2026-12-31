# Phase 15: Real-time updates (Socket.IO)

## Install
    cd backend && npm install socket.io
    cd .. && npm install socket.io-client
Copy `backend/`, `src/` and `docs/` into the project root. No database changes.

## Backend wiring (use `import` in ES modules)
    const server = http.createServer(app);
    const realtime = createRealtime(server, {
      origin: process.env.CLIENT_ORIGIN,           // e.g. http://localhost:5173
      verify: (token) => {
        const p = jwt.verify(token, process.env.JWT_SECRET);
        return { role: p.role, id: p.id, exp: p.exp }; // match your JWT claim names
      },
    });
    server.listen(PORT);                            // instead of app.listen

Publish after the database write has committed, for example:
    realtime.toUser(ownerId, 'complaint:status_updated', { complaintId, status });
    realtime.toUser(ownerId, 'notification:new', { notificationId });
    realtime.toInvestigators('dataset:completed', { datasetId });   // also :processing, :failed
    realtime.toInvestigators('case:updated', { caseId, status });
    realtime.toInvestigators('alert:updated', { alertId, status });
    realtime.toInvestigators('complaint:new', { complaintId });
After PATCH /api/notifications/:id, emit `notification:read` to that account to sync other tabs.
For Phase 14 alerts, call `generateAlertsLive` in place of `generateAlerts`.

## Frontend wiring
    connectRealtime({ url: import.meta.env.VITE_API_URL, getToken });  // after login
    disconnectRealtime();                                              // on logout
    useLiveRefresh(['alert:new', 'alert:updated'], load);              // in AlertsPage
    useLiveRefresh(['dataset:completed', 'case:updated'], loadDashboard);
    const { items, unread, markRead } = useNotifications(notificationsApi);
Define `notificationsApi` outside components, using your API client and its mock.
Call connectRealtime on page reload too, if already logged in. Add `<ConnectionStatus />` to the header.

## Events and rooms
Payload: `{ eventId, at, data }`, data holds only ids, statuses, severity and type.
Rooms: `user:<id>`, `investigator:<id>`, `investigators`, assigned by the server from the JWT.

## API contract addition
Add the event list and payload above to the contract. Socket auth: `auth.token`, never the URL.
Polling every 10 s now happens only while the socket is not connected. Update the contract's note.

## Limitations
- Delivery is best effort (no outbox or replay). Clients reload from REST after reconnecting.
- One backend instance only; several would need a Socket.IO adapter.
- A token revoked before expiry stays connected until expiry, logout or restart.
- Only connections per account are limited; there is no handshake rate limit.
- Notification inserts and duplicate prevention for non-alert events belong to your existing module.

## Test
    cd backend && node --test test/realtime.test.cjs
