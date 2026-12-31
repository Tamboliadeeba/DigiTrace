import { loadConfig } from '../src/config/env.js';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';

let db;
try {
  db = createPool(loadConfig().databaseUrl);
  const applied = await migrate(db);
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is already up to date.');
} catch (err) {
  console.error(`Migration failed: ${err.message || err.code}`);
  process.exitCode = 1;
} finally {
  await db?.end();
}
