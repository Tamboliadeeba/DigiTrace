const { STATUSES, EVENTS } = require('./service.cjs');

const CATEGORIES = [...new Set(Object.values(EVENTS).map(([c]) => c))];
const COLUMNS = `audit_logs.id::text AS id, investigator_id AS "investigatorId", investigator_name AS "investigatorName", action, category, description,
  resource_type AS "resourceType", resource_id AS "resourceId", status, ip_address AS "ipAddress", request_id AS "requestId", created_at AS "timestamp"`;

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const short = (s) => s.length > 0 && s.length <= 100 && !s.includes('\0');

// Unknown or malformed parameters are rejected, never ignored.
function parse(query, timezone) {
  const where = [], params = [];
  const p = (v) => `$${params.push(v)}`;
  const day = (v) => `(${p(v)}::date::timestamp AT TIME ZONE ${p(timezone)}::text)`;
  const paging = { page: 1, limit: 20, order: 'DESC' };
  for (const [key, value] of Object.entries(query)) {
    const invalid = () => Object.assign(new Error(`Invalid ${key.slice(0, 30)}`), { status: 400 });
    if (typeof value !== 'string') throw invalid();
    if (value === '') continue;
    if (key === 'page' && /^[1-9]\d{0,5}$/.test(value)) paging.page = Number(value);
    else if (key === 'limit' && /^([1-9]\d?|100)$/.test(value)) paging.limit = Number(value);
    else if (key === 'sort' && ['asc', 'desc'].includes(value)) paging.order = value.toUpperCase();
    else if (key === 'category' && CATEGORIES.includes(value)) where.push(`category = ${p(value)}::text`);
    else if (key === 'status' && STATUSES.includes(value)) where.push(`status = ${p(value)}::text`);
    else if (key === 'resourceType' && short(value)) where.push(`resource_type = ${p(value)}::text`);
    else if (key === 'startDate' && isDate(value)) where.push(`created_at >= ${day(value)}`);
    else if (key === 'endDate' && isDate(value)) where.push(`created_at < ${day(value)} + interval '1 day'`);
    else if (key === 'investigator' && short(value)) {
      where.push(`(investigator_id = ${p(value)}::text OR lower(investigator_name) = lower(${p(value)}::text))`);
    } else if (key === 'q' && short(value)) {
      const like = p(`%${value.replace(/[\\%_]/g, '\\$&')}%`);
      where.push(`(${['action', 'description', 'investigator_name', 'resource_id'].map((c) => `${c} ILIKE ${like}::text ESCAPE '\\'`).join(' OR ')})`);
    } else throw invalid();
  }
  return { where, params, p, ...paging };
}

// Without read-all permission an investigator sees only their own records.
function handlers({ pool, canReadAll, timezone = 'Asia/Kolkata', logger = console }) {
  const scoped = async (req, query) => {
    const q = parse(query, timezone);
    if ((await canReadAll(req.user)) !== true) q.where.push(`investigator_id = ${q.p(String(req.user.id))}::text`);
    q.clause = q.where.length ? `WHERE ${q.where.join(' AND ')}` : '';
    return q;
  };
  const wrap = (fn) => async (req, res) => {
    try {
      const data = await fn(req);
      return data ? res.status(200).json({ success: true, data }) : res.status(404).json({ success: false, error: 'Resource not found' });
    } catch (err) {
      if (!err.status) logger.error('audit query failed', err.code || err.name);
      return res.status(err.status || 500).json({ success: false, error: err.status ? err.message : 'Internal server error' });
    }
  };

  const list = wrap(async (req) => {
    const q = await scoped(req, req.query);
    const total = (await pool.query(`SELECT count(*)::int AS n FROM audit_logs ${q.clause}`, q.params)).rows[0].n;
    const n = q.params.length;
    const { rows } = await pool.query(`SELECT ${COLUMNS} FROM audit_logs ${q.clause}
      ORDER BY created_at ${q.order}, audit_logs.id ${q.order} LIMIT $${n + 1}::int OFFSET $${n + 2}::int`,
      [...q.params, q.limit, (q.page - 1) * q.limit]);
    return { logs: rows, pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } };
  });

  const statistics = wrap(async (req) => {
    const q = await scoped(req, req.query);
    return (await pool.query(`SELECT count(*)::int AS "totalEvents",
      (count(*) FILTER (WHERE status = 'SUCCESS'))::int AS "successful",
      (count(*) FILTER (WHERE status = 'FAILED'))::int AS "failed",
      (count(*) FILTER (WHERE status = 'BLOCKED'))::int AS "blocked",
      (count(*) FILTER (WHERE category = 'AUTHENTICATION' AND created_at > now() - interval '24 hours'))::int AS "recentAuthenticationEvents"
      FROM audit_logs ${q.clause}`, q.params)).rows[0];
  });

  const detail = wrap(async (req) => {
    if (!/^\d{1,18}$/.test(req.params.id)) throw Object.assign(new Error('Invalid id'), { status: 400 });
    const q = await scoped(req, {});
    q.where.push(`audit_logs.id = ${q.p(req.params.id)}::bigint`);
    return (await pool.query(`SELECT ${COLUMNS}, metadata FROM audit_logs WHERE ${q.where.join(' AND ')}`, q.params)).rows[0];
  });
  return { list, statistics, detail };
}

// guards = [your authentication, investigator role check]
function createAuditRouter({ express, guards, ...options }) {
  if (!guards?.length || !options.canReadAll) throw new Error('audit routes require guards and canReadAll');
  const router = express.Router();
  const h = handlers(options);
  router.get('/', ...guards, h.list);
  router.get('/statistics', ...guards, h.statistics); // must be before /:id
  router.get('/:id', ...guards, h.detail);
  return router;
}

module.exports = { handlers, createAuditRouter };
