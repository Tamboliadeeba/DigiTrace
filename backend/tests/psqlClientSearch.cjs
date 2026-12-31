// Test-only stand-in for a `pg` pool. Never use in the app.
const { execFile } = require('node:child_process');

const quote = (v) => (v === null ? 'NULL' : Array.isArray(v) ? `ARRAY[${v.map(quote).join(',')}]`
  : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

const createPool = (url) => ({
  query: (sql, params = []) => new Promise((resolve, reject) => {
    const full = sql.replace(/\$(\d+)/g, (_, i) => quote(params[i - 1]));
    const isSelect = /^\s*SELECT/i.test(full);
    const statement = isSelect ? `SELECT COALESCE(json_agg(q), '[]') FROM (${full}) q` : full;
    execFile('psql', [url, '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-c', statement], { maxBuffer: 2 ** 26 },
      (err, stdout, stderr) => (err ? reject(new Error(stderr)) : resolve({ rows: isSelect ? JSON.parse(stdout) : [] })));
  }),
});
module.exports = { createPool };
