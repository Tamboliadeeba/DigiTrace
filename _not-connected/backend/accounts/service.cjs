const crypto = require('node:crypto');

const ID = /^[A-Za-z0-9_.@-]{1,64}$/;
const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const like = (s) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;

// Opaque reference for audit records: letters only, so account numbers are never stored or masked there.
const accountRef = (datasetId, accountId) => `acct-${crypto.createHash('sha256').update(`${datasetId}|${accountId}`).digest('hex')
  .slice(0, 24).replace(/\d/g, (d) => 'ghijklmnop'[d])}`;

// Validates query parameters against {name: test}. Unknown parameters are rejected.
function params(query, rules) {
  const out = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === '') continue;
    if (typeof value !== 'string' || !Object.hasOwn(rules, key) || !rules[key](value)) throw bad(`Invalid ${key.slice(0, 30)}`);
    out[key] = value;
  }
  return out;
}
const oneOf = (...v) => (s) => v.includes(s);
const id = (s) => ID.test(s);
const amount = (s) => /^\d{1,13}(\.\d{1,2})?$/.test(s);
const PAGING = { page: (s) => /^[1-9]\d{0,4}$/.test(s), limit: (s) => /^([1-9]\d?|100)$/.test(s) };

function binder() {
  const values = [];
  return { values, p: (v, type = 'text') => `$${values.push(v)}::${type}` };
}

function createAccountService(pool, cfg) {
  if (!['all', 'own'].includes(cfg.access)) throw new Error("account config: set access to 'all' or 'own'");
  const { datasets: D, transactions: T, risk: R, findings: F, cases: C, caseAccounts: CA, complaints: CO, complaintAccounts: COA } = cfg;
  const own = cfg.access === 'own';
  const rows = async (sql, values) => (await pool.query(sql, values)).rows;
  const visible = (p, column, user) => (own
    ? `${column} IN (SELECT ${D.id} FROM ${D.table} WHERE ${D.owner}::text = ${p(String(user.id))})` : 'TRUE');
  const caseScope = (p, user) => (own ? `c.${C.owner}::text = ${p(String(user.id))}` : 'TRUE');
  const hasCases = Boolean(C && CA);

  // One row per (dataset, account), derived from transactions plus existing analysis results.
  function directory(user, datasetId) {
    const b = binder();
    const { p } = b;
    const side = (column, dir) => `SELECT ${T.datasetId} AS ds, ${column}::text AS acc, ${T.id} AS tx, ${T.time} AS at, '${dir}' AS dir
      FROM ${T.table} WHERE ${column} IS NOT NULL AND ${visible(p, T.datasetId, user)} ${datasetId ? `AND ${T.datasetId}::text = ${p(datasetId)}` : ''}`;
    const base = `SELECT ds, acc, count(DISTINCT tx)::int AS transactions, max(at) AS last_at,
        bool_or(dir = 'in') AS has_in, bool_or(dir = 'out') AS has_out
      FROM (${side(T.sender, 'out')} UNION ALL ${side(T.receiver, 'in')}) x GROUP BY ds, acc`;
    const riskJoin = `LEFT JOIN (SELECT DISTINCT ON (${R.datasetId}, ${R.account}) ${R.datasetId} AS ds, ${R.account}::text AS acc,
        ${R.score}::float8 AS score, upper(${R.level}::text) AS level FROM ${R.table}
      ORDER BY ${R.datasetId}, ${R.account}, ${R.at} DESC, ${R.id} DESC) r USING (ds, acc)`;
    const ruleJoin = F ? `LEFT JOIN (SELECT ${F.datasetId} AS ds, ${F.account}::text AS acc, count(*)::int AS n FROM ${F.table} GROUP BY 1, 2) f USING (ds, acc)` : '';
    const caseJoin = hasCases ? `LEFT JOIN (SELECT ca.${CA.datasetId} AS ds, ca.${CA.account}::text AS acc, array_agg(DISTINCT lower(c.${C.status}::text)) AS statuses
      FROM ${CA.table} ca JOIN ${C.table} c ON c.${C.id} = ca.${CA.caseId} WHERE ${caseScope(p, user)} GROUP BY 1, 2) k USING (ds, acc)` : '';
    const sql = `SELECT b.acc AS "accountId", b.ds::text AS "datasetId", r.score AS "riskScore", r.level AS "riskLevel",
        ${F ? 'COALESCE(f.n, 0)' : 'NULL::int'} AS "triggeredRules", b.transactions, b.last_at AS "lastActivity",
        CASE WHEN b.has_in AND b.has_out THEN 'both' WHEN b.has_in THEN 'incoming_only' ELSE 'outgoing_only' END AS activity,
        ${hasCases ? 'k.statuses' : 'NULL::text[]'} AS "caseStatuses"
      FROM (${base}) b ${riskJoin} ${ruleJoin} ${caseJoin}`;
    return { sql, ...b };
  }

  async function list(user, query) {
    const q = params(query, { ...PAGING, datasetId: id, q: (s) => s.length <= 64 && !s.includes('\0'), riskLevel: oneOf('LOW', 'MEDIUM', 'HIGH'),
      minScore: amount, maxScore: amount, activity: oneOf('both', 'incoming_only', 'outgoing_only'), hasRules: oneOf('true', 'false'),
      caseStatus: id, sort: oneOf('lastActivity', 'riskScore', 'transactions'), order: oneOf('asc', 'desc') });
    if ((q.hasRules && !F) || (q.caseStatus && !hasCases)) throw bad('Filter is not available');
    const { sql, values, p } = directory(user, q.datasetId);
    const where = [];
    if (q.q) where.push(`"accountId" ILIKE ${p(like(q.q))} ESCAPE '\\'`);
    if (q.riskLevel) where.push(`"riskLevel" = ${p(q.riskLevel)}`);
    if (q.minScore) where.push(`"riskScore" >= ${p(q.minScore, 'float8')}`);
    if (q.maxScore) where.push(`"riskScore" <= ${p(q.maxScore, 'float8')}`);
    if (q.activity) where.push(`activity = ${p(q.activity)}`);
    if (q.hasRules) where.push(`"triggeredRules" ${q.hasRules === 'true' ? '>' : '='} 0`);
    if (q.caseStatus) where.push(`${p(q.caseStatus.toLowerCase())} = ANY("caseStatuses")`);
    const filtered = `SELECT * FROM (${sql}) a ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
    const page = Number(q.page || 1), limit = Number(q.limit || 20);
    const total = (await rows(`SELECT count(*)::int AS n FROM (${filtered}) z`, values))[0].n;
    const n = values.length;
    const data = await rows(`${filtered} ORDER BY "${q.sort || 'lastActivity'}" ${(q.order || 'desc').toUpperCase()} NULLS LAST, "accountId", "datasetId"
      LIMIT $${n + 1}::int OFFSET $${n + 2}::int`, [...values, limit, (page - 1) * limit]);
    return { accounts: data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async function statistics(user, query) {
    const q = params(query, { datasetId: id });
    const { sql, values } = directory(user, q.datasetId);
    return (await rows(`SELECT count(*)::int AS "totalAccounts", (count("riskLevel"))::int AS "analysedAccounts",
      (count(*) FILTER (WHERE "riskLevel" = 'HIGH'))::int AS high, (count(*) FILTER (WHERE "riskLevel" = 'MEDIUM'))::int AS medium,
      (count(*) FILTER (WHERE "riskLevel" = 'LOW'))::int AS low,
      ${F ? '(count(*) FILTER (WHERE "triggeredRules" > 0))::int' : 'NULL::int'} AS "accountsWithRules",
      ${hasCases ? '(count("caseStatuses"))::int' : 'NULL::int'} AS "accountsWithCases"
      FROM (${sql}) a`, values))[0];
  }

  // Confirms the account exists in a dataset this investigator may see. Same 404 for both cases.
  async function locate(user, accountId, datasetId) {
    if (!ID.test(accountId || '')) throw bad('Invalid accountId');
    if (!datasetId || !ID.test(datasetId)) throw bad('datasetId is required');
    const b = binder();
    const found = await rows(`SELECT 1 AS ok FROM ${T.table} WHERE ${T.datasetId}::text = ${b.p(datasetId)} AND ${visible(b.p, T.datasetId, user)}
      AND (${T.sender}::text = ${b.p(accountId)} OR ${T.receiver}::text = ${b.p(accountId)}) LIMIT 1`, b.values);
    if (!found.length) throw bad('Account not found', 404);
    return { accountId, datasetId };
  }
  const mine = (p, a) => `${T.datasetId}::text = ${p(a.datasetId)} AND (${T.sender}::text = ${p(a.accountId)} OR ${T.receiver}::text = ${p(a.accountId)})`;

  async function overview(user, accountId, query) {
    const a = await locate(user, accountId, params(query, { datasetId: id }).datasetId);
    const b = binder();
    const me = b.p(a.accountId);
    const incoming = `${T.receiver}::text = ${me}`, outgoing = `${T.sender}::text = ${me}`;
    const [summary] = await rows(`SELECT count(*)::int AS "totalTransactions",
      (count(*) FILTER (WHERE ${incoming}))::int AS "incomingCount", (count(*) FILTER (WHERE ${outgoing}))::int AS "outgoingCount",
      COALESCE(sum(${T.amount}) FILTER (WHERE ${incoming}), 0)::float8 AS "incomingAmount",
      COALESCE(sum(${T.amount}) FILTER (WHERE ${outgoing}), 0)::float8 AS "outgoingAmount",
      round(avg(${T.amount})::numeric, 2)::float8 AS "averageAmount", max(${T.amount})::float8 AS "largestAmount",
      min(${T.time}) AS "firstSeen", max(${T.time}) AS "lastSeen" FROM ${T.table} WHERE ${mine(b.p, a)}`, b.values);
    const t = binder();
    const acc = t.p(a.accountId);
    const activity = await rows(`SELECT * FROM (SELECT to_char(${T.time} AT TIME ZONE ${t.p(cfg.timezone)}, 'YYYY-MM-DD') AS date, count(*)::int AS count,
      COALESCE(sum(${T.amount}) FILTER (WHERE ${T.receiver}::text = ${acc}), 0)::float8 AS "incomingAmount",
      COALESCE(sum(${T.amount}) FILTER (WHERE ${T.sender}::text = ${acc}), 0)::float8 AS "outgoingAmount"
      FROM ${T.table} WHERE ${mine(t.p, a)} AND ${T.time} IS NOT NULL GROUP BY 1 ORDER BY 1 DESC LIMIT 90) d ORDER BY date`, t.values);
    return { ...a, summary, activity, riskAssessment: await riskAssessment(a), ...(await associations(user, a)) };
  }

  async function riskAssessment(a) {
    const b = binder();
    const [ml] = await rows(`SELECT ${R.score}::float8 AS "riskScore", upper(${R.level}::text) AS "riskLevel",
      ${R.model ? `${R.model}::text` : 'NULL'} AS "modelVersion", ${R.at} AS "analysedAt" FROM ${R.table}
      WHERE ${R.datasetId}::text = ${b.p(a.datasetId)} AND ${R.account}::text = ${b.p(a.accountId)} ORDER BY ${R.at} DESC, ${R.id} DESC LIMIT 1`, b.values);
    let ruleFindings = null, highestRuleSeverity = null;
    if (F) {
      const f = binder();
      ruleFindings = await rows(`SELECT 'BUSINESS_RULE' AS source, ${F.title} AS title, ${F.severity} AS severity,
        to_jsonb(${F.transactionIds}) AS "transactionIds", ${F.observed} AS observed, ${F.explanation} AS explanation, ${F.at} AS "detectedAt"
        FROM ${F.table} WHERE ${F.datasetId}::text = ${f.p(a.datasetId)} AND ${F.account}::text = ${f.p(a.accountId)} ORDER BY ${F.at} DESC LIMIT 200`, f.values);
      const rank = (s) => cfg.severityOrder.indexOf(String(s).toLowerCase());
      highestRuleSeverity = ruleFindings.reduce((best, x) => (best === null || rank(x.severity) > rank(best) ? x.severity : best), null);
    }
    // ML output and rule findings stay separate; no combined score is calculated here.
    return { ml: ml || null, ruleFindings, triggeredRuleCount: ruleFindings?.length ?? null, highestRuleSeverity };
  }

  // Only rows in the link tables count as associations.
  async function associations(user, a) {
    let relatedCases = null, relatedComplaints = null;
    if (hasCases) {
      const b = binder();
      relatedCases = await rows(`SELECT DISTINCT c.${C.id}::text AS "caseId", c.${C.status}::text AS status FROM ${CA.table} ca
        JOIN ${C.table} c ON c.${C.id} = ca.${CA.caseId} WHERE ca.${CA.datasetId}::text = ${b.p(a.datasetId)}
        AND ca.${CA.account}::text = ${b.p(a.accountId)} AND ${caseScope(b.p, user)}`, b.values);
    }
    if (CO && COA) {
      const b = binder();
      relatedComplaints = await rows(`SELECT DISTINCT o.${CO.id}::text AS "complaintId", o.${CO.status}::text AS status FROM ${COA.table} l
        JOIN ${CO.table} o ON o.${CO.id} = l.${COA.complaintId} WHERE l.${COA.datasetId}::text = ${b.p(a.datasetId)} AND l.${COA.account}::text = ${b.p(a.accountId)}`, b.values);
    }
    return { relatedCases, relatedComplaints };
  }

  async function transactions(user, accountId, query) {
    const q = params(query, { ...PAGING, datasetId: id, direction: oneOf('incoming', 'outgoing'), counterparty: id,
      q: (s) => s.length <= 64 && !s.includes('\0'), startDate: isDate, endDate: isDate, minAmount: amount, maxAmount: amount,
      sort: oneOf('time', 'amount'), order: oneOf('asc', 'desc') });
    const a = await locate(user, accountId, q.datasetId);
    const b = binder();
    const { p } = b;
    const me = p(a.accountId);
    const where = [mine(p, a)];
    if (q.direction) where.push(`${q.direction === 'incoming' ? T.receiver : T.sender}::text = ${me}`);
    if (q.counterparty) { const other = p(q.counterparty); where.push(`(${T.sender}::text = ${other} OR ${T.receiver}::text = ${other})`); }
    if (q.q) { const s = p(like(q.q)); where.push(`(${[T.ref, T.sender, T.receiver].map((c) => `${c}::text ILIKE ${s} ESCAPE '\\'`).join(' OR ')})`); }
    const day = (v) => `(${p(v, 'date')}::timestamp AT TIME ZONE ${p(cfg.timezone)})`;
    if (q.startDate) where.push(`${T.time} >= ${day(q.startDate)}`);
    if (q.endDate) where.push(`${T.time} < ${day(q.endDate)} + interval '1 day'`);
    if (q.minAmount) where.push(`${T.amount} >= ${p(q.minAmount, 'numeric')}`);
    if (q.maxAmount) where.push(`${T.amount} <= ${p(q.maxAmount, 'numeric')}`);
    const clause = `FROM ${T.table} WHERE ${where.join(' AND ')}`;
    const page = Number(q.page || 1), limit = Number(q.limit || 20);
    const total = (await rows(`SELECT count(*)::int AS n FROM (SELECT ${me} AS me ${clause}) z`, b.values))[0].n;
    const n = b.values.length;
    const data = await rows(`SELECT ${T.id}::text AS id, ${T.ref}::text AS "transactionId", ${T.sender}::text AS "sourceAccount",
      ${T.receiver}::text AS "destinationAccount", ${T.amount}::float8 AS amount, ${T.time} AS "timestamp", ${T.datasetId}::text AS "datasetId",
      CASE WHEN ${T.sender}::text = ${me} AND ${T.receiver}::text = ${me} THEN 'self' WHEN ${T.receiver}::text = ${me} THEN 'incoming' ELSE 'outgoing' END AS direction
      ${clause} ORDER BY ${q.sort === 'amount' ? T.amount : T.time} ${(q.order || 'desc').toUpperCase()} NULLS LAST, ${T.id}
      LIMIT $${n + 1}::int OFFSET $${n + 2}::int`, [...b.values, limit, (page - 1) * limit]);
    // Risk indicator: titles of rule findings that list this transaction.
    const found = F ? (await riskAssessment(a)).ruleFindings : null;
    for (const row of data) {
      row.riskIndicators = found && found.filter((f) => (f.transactionIds || []).map(String).includes(row.transactionId)).map((f) => ({ title: f.title, severity: f.severity }));
    }
    return { transactions: data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  // Direct neighbours only, shaped for Cytoscape.js.
  async function relationships(user, accountId, query) {
    const q = params(query, { datasetId: id });
    const a = await locate(user, accountId, q.datasetId);
    const b = binder();
    const me = b.p(a.accountId);
    const edges = await rows(`SELECT ${T.sender}::text AS source, ${T.receiver}::text AS target, count(*)::int AS "transactionCount",
      sum(${T.amount})::float8 AS "totalAmount", min(${T.time}) AS "firstAt", max(${T.time}) AS "lastAt",
      CASE WHEN ${T.sender}::text = ${me} THEN 'outgoing' ELSE 'incoming' END AS direction
      FROM ${T.table} WHERE ${mine(b.p, a)} AND ${T.sender} IS NOT NULL AND ${T.receiver} IS NOT NULL
      GROUP BY 1, 2, 7 ORDER BY 4 DESC NULLS LAST, 1, 2 LIMIT 101`, b.values);
    const truncated = edges.length > 100;
    const shown = edges.slice(0, 100);
    const ids = [...new Set([a.accountId, ...shown.flatMap((e) => [e.source, e.target])])];
    const r = binder();
    const ds = r.p(a.datasetId);
    const levels = await rows(`SELECT DISTINCT ON (${R.account}) ${R.account}::text AS acc, upper(${R.level}::text) AS level FROM ${R.table}
      WHERE ${R.datasetId}::text = ${ds} AND ${R.account}::text IN (${ids.map((x) => r.p(x)).join(', ')}) ORDER BY ${R.account}, ${R.at} DESC, ${R.id} DESC`, r.values);
    const level = new Map(levels.map((x) => [x.acc, x.level]));
    return {
      nodes: ids.map((x) => ({ data: { id: x, riskLevel: level.get(x) || null, selected: x === a.accountId } })),
      edges: shown.map((e) => ({ data: { id: `${e.source}>${e.target}`, ...e } })),
      truncated,
    };
  }

  // Case history and central audit records are returned as two separate lists.
  async function history(user, accountId, query) {
    const a = await locate(user, accountId, params(query, { datasetId: id }).datasetId);
    const r = binder();
    const assessments = await rows(`SELECT ${R.score}::float8 AS "riskScore", upper(${R.level}::text) AS "riskLevel", ${R.at} AS "at" FROM ${R.table}
      WHERE ${R.datasetId}::text = ${r.p(a.datasetId)} AND ${R.account}::text = ${r.p(a.accountId)} ORDER BY ${R.at} DESC LIMIT 100`, r.values);
    const H = cfg.caseHistory;
    let caseHistory = null;
    if (hasCases && H) {
      const b = binder();
      caseHistory = await rows(`SELECT h.${H.caseId}::text AS "caseId", h.${H.action} AS action, ${H.remark ? `h.${H.remark}` : 'NULL'} AS remark, h.${H.at} AS "at"
        FROM ${H.table} h JOIN ${C.table} c ON c.${C.id} = h.${H.caseId} WHERE ${caseScope(b.p, user)} AND EXISTS (SELECT 1 FROM ${CA.table} ca
        WHERE ca.${CA.caseId} = c.${C.id} AND ca.${CA.datasetId}::text = ${b.p(a.datasetId)} AND ca.${CA.account}::text = ${b.p(a.accountId)})
        ORDER BY h.${H.at} DESC LIMIT 100`, b.values);
    }
    let auditActivity = null;
    if (cfg.audit) {
      const b = binder();
      const scope = own ? `AND investigator_id = ${b.p(String(user.id))}` : '';
      auditActivity = await rows(`SELECT action, investigator_name AS "investigatorName", status, created_at AS "at" FROM ${cfg.audit.table}
        WHERE resource_type = 'account' AND resource_id = ${b.p(accountRef(a.datasetId, a.accountId))} ${scope} ORDER BY created_at DESC LIMIT 100`, b.values);
    }
    return { assessments, caseHistory, auditActivity };
  }

  const risk = async (user, accountId, query) => riskAssessment(await locate(user, accountId, params(query, { datasetId: id }).datasetId));

  return { list, statistics, overview, transactions, relationships, risk, history };
}

module.exports = { createAccountService, accountRef };
