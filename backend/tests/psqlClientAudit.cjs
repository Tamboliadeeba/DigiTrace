// Test-only stand-in for a `pg` pool: one serialized psql session. Never use in the app.
const { spawn } = require('node:child_process');

const quote = (v) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

function createPool(url) {
  const proc = spawn('psql', [url, '-X', '-q', '-t', '-A', '-v', 'VERBOSITY=verbose'], { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '', n = 0, lock = Promise.resolve();
  proc.stdout.on('data', (d) => { out += d; });
  proc.stderr.on('data', (d) => { out += d; });
  const send = (sql) => new Promise((resolve, reject) => {
    const mark = `__done${++n}__`;
    const start = out.length;
    proc.stdin.write(`${sql}\n\\warn ${mark}\n\\echo ${mark}\n`);
    const timer = setInterval(() => {
      const chunk = out.slice(start);
      if (chunk.split(mark).length < 3) return;
      clearInterval(timer);
      const text = chunk.split('\n').filter((l) => l !== mark).join('\n').trim();
      const error = text.match(/ERROR:\s+([0-9A-Z]{5}):\s*(.*)/);
      if (error) reject(Object.assign(new Error(error[2]), { code: error[1] }));
      else resolve(text);
    }, 5);
  });
  const query = async (sql, params = []) => {
    const full = sql.replace(/\$(\d+)/g, (_, i) => quote(params[i - 1]));
    if (/^\s*SELECT/i.test(full)) return { rows: JSON.parse(await send(`SELECT COALESCE(json_agg(q), '[]') FROM (${full}) q;`)) };
    if (/RETURNING/.test(full)) return { rows: JSON.parse(await send(`WITH w AS (${full}) SELECT COALESCE(json_agg(w), '[]') FROM w;`)) };
    await send(`${full};`);
    return { rows: [] };
  };
  // connect() holds the session until release(), so transactions never interleave.
  const connect = async () => {
    const before = lock;
    let release;
    lock = new Promise((r) => { release = r; });
    await before;
    return { query, release };
  };
  const single = async (sql, params) => {
    const c = await connect();
    try { return await c.query(sql, params); } finally { c.release(); }
  };
  return { query: single, connect, end: () => proc.stdin.end() };
}
module.exports = { createPool };
