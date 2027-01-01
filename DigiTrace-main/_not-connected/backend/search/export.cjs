const { COLUMNS, ID, bad, parseFilters, buildQuery } = require('./service.cjs');

function csvCell(value) {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^\s*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) s = `'${s}`; // spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
}
const toCsv = (columns, rows) => `\uFEFF${[columns, ...rows.map((r) => columns.map((c) => r[c]))]
  .map((line) => line.map(csvCell).join(',')).join('\r\n')}\r\n`;

const utc = (v) => (v ? new Date(v).toISOString() : null);

async function createExport(pool, cfg, body, userId, now = new Date()) {
  const { type, format, filters: input = {}, ids, ...unknown } = body || {};
  if (Object.keys(unknown).length) throw bad('Unexpected field in request');
  if (typeof type !== 'string' || !Object.hasOwn(cfg.types, type) || cfg.types[type].exportable === false) throw bad('Unsupported record type');
  if (!['csv', 'json'].includes(format)) throw bad('format must be csv or json');
  if (ids !== undefined && (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every((i) => typeof i === 'string' && ID.test(i)))) {
    throw bad('Invalid ids');
  }
  const filters = parseFilters(cfg, { ...input, type: undefined });
  const wanted = ids && [...new Set(ids)];
  const { sql, params } = buildQuery(cfg, { ...filters, type }, userId, { ids: wanted, exporting: true });
  const max = cfg.maxExportRows;
  const { rows } = await pool.query(`SELECT * FROM (${sql}) u ORDER BY "createdAt" DESC NULLS LAST, id LIMIT $${params.length + 1}::int`,
    [...params, max + 1]);
  // Never truncate silently.
  if (rows.length > max) throw bad(`More than ${max} records. Narrow the filters.`, 413);
  // Any requested id that is missing or not permitted rejects the whole export.
  if (wanted && rows.length !== wanted.length) throw bad('One or more records were not found', 404);
  const columns = ['type', ...COLUMNS].filter((c) => c === 'id' || c === 'type' || rows.some((r) => r[c] !== null));
  const records = rows.map((r) => Object.fromEntries(columns.map((c) => [c, c === 'createdAt' ? utc(r[c]) : r[c]])));
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  return {
    fileName: `digitrace-${type}-${stamp}.${format}`,
    contentType: format === 'csv' ? 'text/csv; charset=utf-8' : 'application/json; charset=utf-8',
    count: records.length,
    content: format === 'csv' ? toCsv(columns, records)
      : JSON.stringify({ exportedAt: now.toISOString(), recordType: type, filters, count: records.length, records }, null, 2),
  };
}

module.exports = { createExport, toCsv, csvCell };
