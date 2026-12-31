// Removes files left behind by a failed delete or a crash during upload.
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { loadConfig } from '../src/config/env.js';
import { createPool } from '../src/database/pool.js';
import { KEY, localStorage } from '../src/storage/localStorage.js';

let db;
try {
  const config = loadConfig();
  db = createPool(config.databaseUrl);
  const storage = localStorage(config.evidenceDir);
  // Read the folder first; files newer than an hour may belong to an upload in progress.
  const files = await readdir(config.evidenceDir).catch((err) => { if (err.code === 'ENOENT') return []; throw err; });
  const { rows } = await db.query('SELECT storage_key FROM evidence WHERE deleted_at IS NULL');
  // An empty table with files present usually means the wrong database, so nothing is touched.
  const { rows: [{ any }] } = await db.query('SELECT EXISTS (SELECT 1 FROM evidence) AS any');
  if (!any && files.length) throw new Error('The database has no evidence records. Check DATABASE_URL.');
  const keep = new Set(rows.map((r) => r.storage_key));
  let removed = 0;
  for (const name of files) {
    if (!KEY.test(name) || keep.has(name) || Date.now() - (await stat(join(config.evidenceDir, name))).mtimeMs < 3600e3) continue;
    await storage.remove(name);
    removed += 1;
  }
  console.log(`Removed ${removed} unused file(s).`);
} catch (err) {
  console.error(err.message || err.code);
  process.exitCode = 1;
} finally {
  await db?.end();
}
