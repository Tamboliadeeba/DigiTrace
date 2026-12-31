const express = require('express');
const { randomUUID } = require('crypto');
const { CATEGORIES } = require('./events.cjs');

const COLS = `id, title, message, read, category, priority, resource_type AS "resourceType",
 resource_id AS "resourceId", created_at AS "createdAt", read_at AS "readAt", delivery_status AS "deliveryStatus"`;
const FILTERS = { all: '', unread: 'AND NOT read', read: 'AND read', high: `AND priority='HIGH'`, critical: `AND priority='CRITICAL'` };
const fail = (status, message) => Object.assign(new Error(message), { status });
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'Unexpected server error' });
});

// auth: your login middleware. identify(req) returns { role, id } from the verified JWT.
module.exports = function notificationRoutes({ pool, auth, identify, audit, realtime }) {
  if (!pool || !auth?.length || !identify || !audit) throw new Error('notificationRoutes: missing option');
  const router = express.Router();
  router.use(auth, express.json());
  const me = (req) => { const { role, id } = identify(req); return [role, id]; };
  const OWN = 'recipient_role=$1 AND recipient_id=$2';
  const syncTabs = (req) => {
    const [role, id] = me(req);
    realtime?.io.to(`${role}:${id}`).emit('notification:read', { eventId: randomUUID(), data: {} });
  };

  router.get('/', wrap(async (req, res) => {
    const filter = req.query.filter || 'all';
    const page = Number(req.query.page || 1), limit = Number(req.query.limit || 20);
    if (!Object.hasOwn(FILTERS, filter) || !Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw fail(400, 'Invalid query');
    const { rows } = await pool.query(`SELECT ${COLS} FROM notifications WHERE ${OWN} ${FILTERS[filter]}
      ORDER BY created_at DESC, id DESC LIMIT $3 OFFSET $4`, [...me(req), limit, (page - 1) * limit]);
    const count = await pool.query(`SELECT count(*)::int AS n FROM notifications WHERE ${OWN} ${FILTERS[filter]}`, me(req));
    if (rows.length) {
      await pool.query(`UPDATE notifications SET delivery_status='DELIVERED' WHERE ${OWN} AND id::text = ANY($3)`,
        [...me(req), rows.map((r) => String(r.id))]);
    }
    res.json({ notifications: rows, total: count.rows[0].n, page, limit });
  }));
  router.get('/unread-count', wrap(async (req, res) => {
    const { rows } = await pool.query(`SELECT count(*)::int AS count FROM notifications WHERE ${OWN} AND NOT read`, me(req));
    res.json(rows[0]);
  }));
  router.get('/preferences', wrap(async (req, res) => {
    const { rows } = await pool.query(`SELECT category, enabled FROM notification_preferences WHERE ${OWN}`, me(req));
    res.json({ preferences: { ...Object.fromEntries(CATEGORIES.map((c) => [c, true])), ...Object.fromEntries(rows.map((r) => [r.category, r.enabled])) } });
  }));
  router.patch('/preferences', wrap(async (req, res) => {
    const entries = Object.entries(req.body?.preferences || {});
    if (!entries.length || entries.some(([c, v]) => !CATEGORIES.includes(c) || typeof v !== 'boolean')) throw fail(400, 'Invalid preferences');
    for (const [category, enabled] of entries) {
      await pool.query(`INSERT INTO notification_preferences VALUES ($1,$2,$3,$4)
        ON CONFLICT (recipient_role,recipient_id,category) DO UPDATE SET enabled=$4`, [...me(req), category, enabled]);
    }
    const [role, id] = me(req);
    await audit({ action: 'NOTIFICATION_PREFERENCES_CHANGED', role, by: id, changes: Object.fromEntries(entries) });
    res.json({ updated: entries.length });
  }));
  router.patch('/read-all', wrap(async (req, res) => {
    const { rowCount } = await pool.query(`UPDATE notifications SET read=true, read_at=now() WHERE ${OWN} AND NOT read`, me(req));
    syncTabs(req);
    res.json({ updated: rowCount });
  }));
  router.get('/:id', wrap(async (req, res) => {
    const { rows } = await pool.query(`SELECT ${COLS} FROM notifications WHERE ${OWN} AND id::text=$3`, [...me(req), req.params.id]);
    if (!rows.length) throw fail(404, 'Notification not found');
    res.json(rows[0]);
  }));
  router.patch('/:id', wrap(async (req, res) => {
    const { read } = req.body || {};
    if (typeof read !== 'boolean') throw fail(400, 'read must be true or false');
    const { rows } = await pool.query(`UPDATE notifications SET read=$4, read_at=CASE WHEN $4 THEN now() END
      WHERE ${OWN} AND id::text=$3 RETURNING id, read`, [...me(req), req.params.id, read]);
    if (!rows.length) throw fail(404, 'Notification not found');
    syncTabs(req);
    res.json(rows[0]);
  }));
  return router;
};
