import { loadConfig } from '../src/config/env.js';
import { createPool } from '../src/database/pool.js';
import { rollback } from '../src/database/rollback.js';

let db;
try {
  db = createPool(loadConfig().databaseUrl);
  console.log(`Rolled back: ${await rollback(db)}`);
} catch (err) {
  console.error(err.message || err.code);
  process.exitCode = 1;
} finally {
  await db?.end();
}
