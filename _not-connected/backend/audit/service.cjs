const crypto = require('node:crypto');
const EVENTS = require('./events.cjs');

const STATUSES = ['SUCCESS', 'FAILED', 'BLOCKED'];
const SECRET_KEY = /pass|token|secret|authorization|cookie|credential|otp|^pin$|cvv/i;

// Redacts JWT-shaped strings and masks long digit runs (account/card numbers).
const maskText = (s) => String(s).replace(/eyJ[\w-]+\.[\w-]+\.[\w-]*/g, '[redacted]')
  .replace(/\d(?:[ -]?\d){8,}/g, (m) => `****${m.replace(/\D/g, '').slice(-4)}`).slice(0, 500);

function sanitise(v, depth = 0) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isInteger(v) && Math.abs(v) >= 1e8 ? maskText(v) : v;
  if (typeof v === 'string') return maskText(v);
  if (depth >= 3 || typeof v !== 'object') return '[omitted]';
  if (Array.isArray(v)) return v.slice(0, 20).map((x) => sanitise(x, depth + 1));
  return Object.fromEntries(Object.entries(v).slice(0, 20).map(([k, x]) => [k, SECRET_KEY.test(k) ? '[redacted]' : sanitise(x, depth + 1)]));
}

// `db` is a pool or a transaction client. id and timestamp are set by the database.
async function record(db, e) {
  if (!Object.hasOwn(EVENTS, e.action)) throw new Error(`unknown audit action: ${e.action}`);
  const status = e.status || 'SUCCESS';
  if (!STATUSES.includes(status)) throw new Error(`unknown audit status: ${status}`);
  const [category, description] = EVENTS[e.action];
  const text = (v) => (v === undefined || v === null ? null : maskText(v));
  const id = (v) => (v === undefined || v === null ? null : String(v).slice(0, 100));
  const { rows } = await db.query(
    `INSERT INTO audit_logs (investigator_id, investigator_name, action, category, description, resource_type, resource_id, ip_address, request_id, status, metadata)
     VALUES ($1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, $8::text, $9::text, $10::text, $11::jsonb) RETURNING id::text AS id`,
    [id(e.investigatorId), text(e.investigatorName), e.action, category, text(e.description) || description, text(e.resourceType),
      text(e.resourceId), id(e.ip), id(e.requestId), status, JSON.stringify(sanitise(e.metadata || {}))]);
  return rows[0].id;
}

// Never throws. A failed write goes to stderr with the event, so it is not lost silently.
async function recordSafe(db, e, log = console.error) {
  try {
    return await record(db, e);
  } catch (err) {
    log(JSON.stringify({ level: 'critical', msg: 'audit write failed', reason: err.code || err.message, event: sanitise({ ...e }), at: new Date().toISOString() }));
    return null;
  }
}

const fromRequest = (req) => ({
  investigatorId: req.user?.id, investigatorName: req.user?.name || req.user?.username, ip: req.ip, requestId: req.id,
});

// Business change and its SUCCESS record commit together; on failure a FAILED record is kept.
async function withAudit(pool, req, event, work) {
  const client = await pool.connect();
  let error;
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await record(client, { ...fromRequest(req), ...event, status: 'SUCCESS' });
    await client.query('COMMIT');
    req.audited = true;
    return result;
  } catch (err) {
    error = err;
    await client.query('ROLLBACK').catch(() => {});
  } finally {
    client.release();
  }
  await recordSafe(pool, { ...fromRequest(req), ...event, status: 'FAILED' });
  req.audited = true;
  throw error;
}

const requestId = (req, res, next) => {
  req.id = crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
};

module.exports = { STATUSES, EVENTS, sanitise, record, recordSafe, withAudit, fromRequest, requestId };
