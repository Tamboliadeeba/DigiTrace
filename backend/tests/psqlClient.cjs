// Test-only stand-in for a `pg` pool, driving one psql session. Never use in the app.
const { spawn } = require('node:child_process');

const quote = (v) => (v === null ? 'NULL'
  : Array.isArray(v) ? `ARRAY[${v.map(quote).join(',')}]`
  : typeof v === 'number' ? String(v)
  : `'${String(v).replace(/'/g, "''")}'`);

function createPool(url) {
  const proc = spawn('psql', [url, '-X', '-q', '-t', '-A', '-v', 'VERBOSITY=verbose'], { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '';
  proc.stdout.on('data', (d) => { out += d; });
  proc.stderr.on('data', (d) => { out += d; });
  proc.stderr.setEncoding('utf8');
  let n = 0;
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
    if (/^\s*(SELECT|WITH)/i.test(full)) {
      const text = await send(`SELECT COALESCE(json_agg(q), '[]') FROM (${full}) q;`);
      return { rows: JSON.parse(text) };
    }
    await send(`${full};`);
    return { rows: [] };
  };
  return { query, connect: async () => ({ query, release() {} }), end: () => proc.stdin.end() };
}
module.exports = { createPool };
