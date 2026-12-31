const COLUMNS = ['id', 'reference', 'title', 'description', 'category', 'status', 'severity', 'riskLevel', 'sender', 'receiver', 'datasetId', 'caseId', 'createdBy', 'assignee', 'createdAt'];
const EXACT = ['status', 'severity', 'riskLevel', 'datasetId', 'caseId', 'createdBy', 'assignee'];
const ID = /^[A-Za-z0-9_.@-]{1,64}$/;
const bad = (message, status = 400) => Object.assign(new Error(message), { status });

function checkConfig(cfg) {
  if (!['all', 'own'].includes(cfg.access)) throw new Error("search config: set access to 'all' or 'own'");
}

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

// Rejects anything unknown, so a typo can never silently widen a query.
function parseFilters(cfg, input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw bad('Invalid filters');
  const out = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === '' || value === undefined) continue;
    if (typeof value !== 'string') throw bad(`Invalid ${key.slice(0, 30)}`);
    const v = value.trim();
    let ok = false;
    if (key === 'q') ok = v.length >= 2 && v.length <= 100 && !v.includes('\0');
    else if (key === 'type') ok = v === 'all' || Object.hasOwn(cfg.types, v);
    else if (EXACT.includes(key)) ok = ID.test(v);
    else if (key === 'startDate' || key === 'endDate') ok = isDate(v);
    if (!ok) throw bad(`Invalid ${key.slice(0, 30)}`);
    out[key] = v;
  }
  if (out.startDate && out.endDate && out.startDate > out.endDate) throw bad('startDate is after endDate');
  return out;
}

const supports = (def, key) => (key === 'startDate' || key === 'endDate' ? Boolean(def.fields.createdAt) : Boolean(def.fields[key]));

// Builds one SELECT per record type. Identifiers come from config only; values are parameters.
function selectFor(cfg, type, filters, userId, p, ids) {
  const def = cfg.types[type];
  const own = cfg.access === 'own';
  const col = (name) => (def.fields[name] ? `t.${def.fields[name]}` : null);
  const me = () => `${p(String(userId))}::text`;
  const datasetScope = own && def.datasetScoped
    ? `dataset_id IN (SELECT ${cfg.datasets.id} FROM ${cfg.datasets.table} WHERE ${cfg.datasets.owner}::text = ${me()})` : 'TRUE';
  const derived = def.from.includes('{datasetScope}');
  const from = derived ? def.from.replace('{datasetScope}', datasetScope) : def.from;
  const where = [];
  if (own && def.datasetScoped && !derived) where.push(datasetScope);
  if (own && def.owner) where.push(`t.${def.owner}::text = ${me()}`);
  for (const key of EXACT) {
    if (filters[key]) where.push(`lower(${col(key)}::text) = lower(${p(filters[key])}::text)`);
  }
  const day = (value) => `(${p(value)}::date::timestamp AT TIME ZONE ${p(cfg.timezone)}::text)`;
  if (filters.startDate) where.push(`${col('createdAt')} >= ${day(filters.startDate)}`);
  if (filters.endDate) where.push(`${col('createdAt')} < ${day(filters.endDate)} + interval '1 day'`);
  if (filters.q) {
    const like = `%${filters.q.replace(/[\\%_]/g, '\\$&')}%`;
    where.push(`(${def.search.map((f) => `${col(f)}::text ILIKE ${p(like)}::text ESCAPE '\\'`).join(' OR ')})`);
  }
  if (ids) where.push(`${col('id')}::text = ANY(${p(ids)}::text[])`);
  const cols = COLUMNS.map((name) => {
    const expr = col(name);
    if (name === 'createdAt') return `${expr || 'NULL'}::timestamptz AS "createdAt"`;
    return `${expr || 'NULL'}::text AS "${name}"`;
  });
  return `SELECT '${type.toUpperCase()}'::text AS type, ${cols.join(', ')} FROM ${from} t ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
}

function buildQuery(cfg, filters, userId, { ids, exporting } = {}) {
  checkConfig(cfg);
  if (cfg.access === 'own' && (userId === undefined || userId === null)) throw bad('Access denied', 403);
  const type = filters.type || 'all';
  const active = Object.keys(filters).filter((k) => k !== 'q' && k !== 'type');
  const usable = (name) => {
    const def = cfg.types[name];
    return active.every((k) => supports(def, k)) && (!filters.q || def.search.length > 0)
      && (exporting ? def.exportable !== false : def.searchable !== false);
  };
  const names = type === 'all' ? Object.keys(cfg.types).filter(usable) : [type].filter(usable);
  if (type !== 'all' && !names.length) throw bad('Filter or operation not supported for this record type');
  const params = [];
  const p = (v) => `$${params.push(v)}`;
  const sql = names.map((name) => selectFor(cfg, name, filters, userId, p, ids)).join(' UNION ALL ');
  return { sql, params, empty: !names.length };
}

async function search(pool, cfg, query, userId) {
  const { page: rawPage = '1', limit: rawLimit = '20', ...rest } = query;
  if (typeof rawPage !== 'string' || !/^[1-9]\d{0,3}$/.test(rawPage)) throw bad('Invalid page');
  if (typeof rawLimit !== 'string' || !/^([1-9]\d?|100)$/.test(rawLimit)) throw bad('Invalid limit');
  const filters = parseFilters(cfg, rest);
  if (!filters.q && (!filters.type || filters.type === 'all')) throw bad('Enter at least 2 characters or choose a record type');
  const page = Number(rawPage), limit = Number(rawLimit);
  const { sql, params, empty } = buildQuery(cfg, filters, userId);
  if (empty) return { results: [], pagination: { page, limit, total: 0, totalPages: 0 } };
  const total = (await pool.query(`SELECT count(*)::int AS n FROM (${sql}) u`, params)).rows[0].n;
  const n = params.length;
  const { rows } = await pool.query(`SELECT * FROM (${sql}) u ORDER BY "createdAt" DESC NULLS LAST, type, id
    LIMIT $${n + 1}::int OFFSET $${n + 2}::int`, [...params, limit, (page - 1) * limit]);
  return { results: rows, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

// Filter options the UI should show for each record type.
function describeFilters(cfg) {
  return Object.entries(cfg.types).map(([type, def]) => ({
    type, searchable: def.searchable !== false, exportable: def.exportable !== false,
    filters: [...EXACT, 'startDate', 'endDate'].filter((k) => supports(def, k)),
  }));
}

module.exports = { COLUMNS, ID, bad, checkConfig, parseFilters, buildQuery, search, describeFilters };
