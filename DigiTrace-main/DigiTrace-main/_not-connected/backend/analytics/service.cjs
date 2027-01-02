const IDENT = /^[a-z_][a-z0-9_]*$/i;

// Identifiers come only from config.cjs, never from a request. Validated anyway.
function checkConfig(cfg) {
  if (!['all', 'own'].includes(cfg.access)) throw new Error("analytics config: set access to 'all' or 'own'");
  for (const table of Object.values(cfg.tables)) {
    for (const v of Object.values(table)) if (!IDENT.test(v)) throw new Error(`analytics config: bad identifier ${v}`);
  }
}

async function getDashboardAnalytics(pool, cfg, { userId, days = 30, limit = 10 } = {}) {
  checkConfig(cfg);
  const own = cfg.access === 'own';
  if (own && (userId === undefined || userId === null)) throw new Error('analytics: userId required');
  const T = cfg.tables, S = cfg.statuses;
  const { complaints: co, cases: ca, history: hi, datasets: ds, transactions: tx, risk: rk } = T;
  const client = await pool.connect();
  const unavailable = [];

  // Collects parameters for one query and returns their placeholders.
  const binder = () => {
    const params = [];
    const p = (v, type) => `$${params.push(v)}::${type}`;
    return { params, p };
  };
  const inList = (p, col, values) => `lower(${col}::text) = ANY(${p(values.map((v) => v.toLowerCase()), 'text[]')})`;
  const scope = (p, col) => (own ? `${col}::text = ${p(String(userId), 'text')}` : 'TRUE');

  // A missing table/column marks that section unavailable (null), never zero.
  // Any other database error is thrown and becomes a 500.
  async function section(name, fn) {
    await client.query('SAVEPOINT s');
    try {
      const out = await fn();
      await client.query('RELEASE SAVEPOINT s');
      return out;
    } catch (err) {
      if (err.code !== '42P01' && err.code !== '42703') throw err;
      await client.query('ROLLBACK TO SAVEPOINT s');
      unavailable.push(name);
      return null;
    }
  }
  const run = async (build) => {
    const b = binder();
    const sql = build(b.p);
    return (await client.query(sql, b.params)).rows;
  };
  const statusCounts = (table, groups, where) => run((p) => `
    SELECT count(*)::int AS total,
      ${Object.entries(groups).map(([k, v]) => `(count(*) FILTER (WHERE ${inList(p, table.status, v)}))::int AS "${k}"`).join(', ')}
    FROM ${table.name} WHERE ${where(p)}`).then((r) => r[0]);

  // Datasets whose stored results are counted: successfully analysed and visible to the caller.
  const goodDatasets = (p) => `SELECT ${ds.id} FROM ${ds.name}
    WHERE ${inList(p, ds.status, S.datasets.analysed)} AND ${scope(p, ds.owner)}`;

  // One row per logical transaction across datasets. Rows without a reference are never merged.
  const uniqueTx = (p) => `
    SELECT DISTINCT ON (k, sender, receiver, amount, at) * FROM (
      SELECT COALESCE('ref:' || ${tx.ref}::text, 'row:' || ${tx.id}::text) AS k,
        ${tx.sender}::text AS sender, ${tx.receiver}::text AS receiver,
        ${tx.amount} AS amount, ${tx.time} AS at
      FROM ${tx.name} WHERE ${tx.datasetId} IN (${goodDatasets(p)})
    ) raw`;

  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');

    const complaints = await section('complaints', () => statusCounts(co, S.complaints, () => 'TRUE'));
    const cases = await section('cases', () => statusCounts(ca, S.cases, (p) => scope(p, ca.owner)));
    const datasets = await section('datasets', () => statusCounts(ds, S.datasets, (p) => scope(p, ds.owner)));

    const datasetExtra = await section('datasetDetails', async () => ({
      totalRows: (await run((p) => `SELECT COALESCE(sum(${ds.rowCount}), 0)::float8 AS n FROM ${ds.name}
        WHERE ${inList(p, ds.status, S.datasets.analysed)} AND ${scope(p, ds.owner)}`))[0].n,
      recent: await run((p) => `SELECT ${ds.id} AS "id", ${ds.fileName} AS "fileName", ${ds.status} AS "status",
        ${ds.uploadedAt} AS "uploadedAt", ${ds.completedAt} AS "completedAt"
        FROM ${ds.name} WHERE ${scope(p, ds.owner)}
        ORDER BY ${ds.uploadedAt} DESC, ${ds.id} DESC LIMIT ${p(limit, 'int')}`),
    }));

    // Latest assessment per account; stored levels are used as-is (no reclassification).
    const risk = await section('risk', () => run((p) => `
      WITH latest AS (
        SELECT DISTINCT ON (${rk.account}) lower(${rk.level}::text) AS level, ${rk.score} AS score
        FROM ${rk.name} WHERE ${rk.datasetId} IN (${goodDatasets(p)})
        ORDER BY ${rk.account}, ${rk.assessedAt} DESC, ${rk.id} DESC
      )
      SELECT (count(*) FILTER (WHERE level = 'high'))::int AS high,
        (count(*) FILTER (WHERE level = 'medium'))::int AS medium,
        (count(*) FILTER (WHERE level = 'low'))::int AS low,
        count(*)::int AS "totalAccounts",
        round(avg(score)::numeric, 2)::float8 AS "averageRiskScore"
      FROM latest`).then((r) => r[0]));

    const transactions = await section('transactions', async () => {
      const [summary] = await run((p) => `
        WITH u AS (${uniqueTx(p)})
        SELECT (SELECT count(*) FROM u)::int AS "totalTransactions",
          (SELECT COALESCE(sum(amount), 0) FROM u)::float8 AS "totalAmount",
          (SELECT round(avg(amount)::numeric, 2) FROM u)::float8 AS "averageAmount",
          (SELECT count(*) FROM (SELECT sender FROM u UNION SELECT receiver FROM u) a(x) WHERE x IS NOT NULL)::int AS "uniqueAccounts"`);
      const trend = await run((p) => `
        WITH u AS (${uniqueTx(p)})
        SELECT * FROM (
          SELECT to_char(at AT TIME ZONE ${p(cfg.timezone, 'text')}, 'YYYY-MM-DD') AS date,
            count(*)::int AS count, sum(amount)::float8 AS amount
          FROM u WHERE at IS NOT NULL GROUP BY 1 ORDER BY 1 DESC LIMIT ${p(days, 'int')}
        ) t ORDER BY date`);
      return { summary, trend };
    });

    const caseTrend = await section('caseTrend', () => run((p) => `
      SELECT * FROM (
        SELECT to_char(${ca.createdAt} AT TIME ZONE ${p(cfg.timezone, 'text')}, 'YYYY-MM-DD') AS date, count(*)::int AS count
        FROM ${ca.name} WHERE ${scope(p, ca.owner)} GROUP BY 1 ORDER BY 1 DESC LIMIT ${p(days, 'int')}
      ) t ORDER BY date`));

    const linked = await section('complaintCaseLink', () => run((p) => `
      SELECT count(DISTINCT ${ca.complaintId})::int AS "complaintsWithCase",
        (count(*) FILTER (WHERE ${ca.complaintId} IS NULL))::int AS "casesWithoutComplaint"
      FROM ${ca.name} WHERE ${scope(p, ca.owner)}`).then((r) => r[0]));

    const recentActivities = await section('recentActivities', () => run((p) => `
      SELECT h.${hi.id} AS "id", h.${hi.caseId} AS "caseId", h.${hi.action} AS "action", h.${hi.createdAt} AS "createdAt"
      FROM ${hi.name} h JOIN ${ca.name} c ON c.${ca.id} = h.${hi.caseId}
      WHERE ${scope(p, `c.${ca.owner}`)}
      ORDER BY h.${hi.createdAt} DESC, h.${hi.id} DESC LIMIT ${p(limit, 'int')}`));

    await client.query('COMMIT');

    const pct = (n) => (risk && risk.totalAccounts ? Math.round((n * 10000) / risk.totalAccounts) / 100 : null);
    return {
      overview: {
        totalComplaints: complaints?.total ?? null,
        pendingComplaints: complaints?.pending ?? null,
        underReviewComplaints: complaints?.underReview ?? null,
        resolvedComplaints: complaints?.resolved ?? null,
        rejectedComplaints: complaints?.rejected ?? null,
        totalCases: cases?.total ?? null,
        openCases: cases?.open ?? null,
        closedCases: cases?.closed ?? null,
        totalDatasets: datasets?.total ?? null,
        analysedDatasets: datasets?.analysed ?? null,
      },
      riskDistribution: risk && { ...risk, percentages: { high: pct(risk.high), medium: pct(risk.medium), low: pct(risk.low) } },
      transactionSummary: transactions && transactions.summary,
      activity: {
        caseCreationTrend: caseTrend,
        transactionTrend: transactions && transactions.trend,
        recentActivities,
      },
      datasetSummary: {
        totalDatasets: datasets?.total ?? null,
        analysedDatasets: datasets?.analysed ?? null,
        pendingDatasets: datasets?.pending ?? null,
        failedDatasets: datasets?.failed ?? null,
        totalRowsProcessed: datasetExtra?.totalRows ?? null,
        recentUploads: datasetExtra?.recent ?? null,
      },
      complaintCaseSummary: linked,
      unavailable,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { getDashboardAnalytics, checkConfig };
