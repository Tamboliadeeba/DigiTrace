const express = require('express');

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
const clean = (v, max) => (typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : null);
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const notFound = (res) => res.status(404).json({ error: 'Ticket not found' });

// requireAuth must verify the session and set req.user = { id, role }.
module.exports = function supportRouter({ pool, requireAuth, staffRoles = ['SUPPORT', 'ADMIN'] }) {
  const router = express.Router();
  router.use(express.json({ limit: '32kb' }), requireAuth);

  const isStaff = (req) => staffRoles.includes(req.user.role);
  const staffOnly = (req, res, next) => (isStaff(req) ? next() : res.status(403).json({ error: 'Support staff only' }));
  const validId = (id) => /^\d{1,18}$/.test(id);

  async function loadTicket(req) {
    if (!validId(req.params.ticketId)) return null;
    const { rows: [ticket] } = await pool.query('SELECT * FROM support_tickets WHERE id = $1', [req.params.ticketId]);
    if (!ticket || (!isStaff(req) && ticket.user_id !== String(req.user.id))) return null;
    const history = await pool.query('SELECT * FROM support_responses WHERE ticket_id = $1 ORDER BY id', [ticket.id]);
    ticket.responses = history.rows.map((r) => ({
      id: r.id,
      message: r.message,
      created_at: r.created_at,
      from_owner: r.author_id === ticket.user_id,
      ...(isStaff(req) && { author_id: r.author_id }),
    }));
    return ticket;
  }

  router.post('/tickets', wrap(async (req, res) => {
    const subject = clean(req.body?.subject, 150);
    const description = clean(req.body?.description, 5000);
    if (!subject || !description) {
      return res.status(400).json({ error: 'Enter a subject (max 150) and a description (max 5000).' });
    }
    const { rows } = await pool.query(
      'INSERT INTO support_tickets (user_id, subject, description) VALUES ($1,$2,$3) RETURNING *',
      [String(req.user.id), subject, description]);
    res.status(201).json(rows[0]);
  }));

  // The signed-in user's own tickets. Must stay above /:ticketId.
  router.get('/tickets/mine', wrap(async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM support_tickets WHERE user_id = $1 ORDER BY id DESC', [String(req.user.id)]);
    res.json(rows);
  }));

  router.get('/tickets', staffOnly, wrap(async (req, res) => {
    const where = [];
    const args = [];
    if (STATUSES.includes(req.query.status)) {
      args.push(req.query.status);
      where.push(`status = $${args.length}`);
    }
    const search = clean(req.query.search, 100);
    if (search) {
      args.push(`%${search.replace(/[\\%_]/g, '\\$&')}%`);
      const p = `$${args.length}`;
      where.push(`(subject ILIKE ${p} OR description ILIKE ${p} OR user_id ILIKE ${p} OR 'SUP-' || lpad(id::text, 6, '0') ILIKE ${p})`);
    }
    const filter = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { rows } = await pool.query(`SELECT * FROM support_tickets ${filter} ORDER BY id DESC LIMIT 200`, args);
    res.json(rows);
  }));

  router.get('/tickets/:ticketId', wrap(async (req, res) => {
    // Other people's tickets return 404, so their existence is not revealed.
    const ticket = await loadTicket(req);
    return ticket ? res.json(ticket) : notFound(res);
  }));

  router.patch('/tickets/:ticketId', staffOnly, wrap(async (req, res) => {
    const { status, response, assignToMe } = req.body || {};
    const message = clean(response, 5000);
    if ((status !== undefined && !STATUSES.includes(status)) || (response !== undefined && !message) ||
        (status === undefined && !message && assignToMe !== true)) {
      return res.status(400).json({ error: 'Send a valid status, response or assignment.' });
    }
    if (!validId(req.params.ticketId)) return notFound(res);
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      const { rowCount } = await db.query(
        'UPDATE support_tickets SET status = COALESCE($2, status), assigned_to = COALESCE($3, assigned_to), updated_at = now() WHERE id = $1',
        [req.params.ticketId, status ?? null, assignToMe === true ? String(req.user.id) : null]);
      if (rowCount && message) {
        await db.query('INSERT INTO support_responses (ticket_id, author_id, message) VALUES ($1,$2,$3)',
          [req.params.ticketId, String(req.user.id), message]);
      }
      await db.query('COMMIT');
      if (!rowCount) return notFound(res);
    } catch (err) {
      await db.query('ROLLBACK');
      throw err;
    } finally {
      db.release();
    }
    res.json(await loadTicket(req));
  }));

  router.use((err, req, res, next) => {
    console.error('support:', err);
    res.status(err.status || 500).json({ error: 'The support request could not be processed.' });
  });
  return router;
};
