import { createServer } from 'node:http';
import { loadConfig } from './src/config/env.js';
import { createApp } from './src/app.js';
import { createPool } from './src/database/pool.js';
import { failInterruptedJobs } from './src/services/analysis.js';

try {
  const config = loadConfig();
  const db = createPool(config.databaseUrl);
  // Fail at startup, not on the first login, if the database is unreachable or not migrated.
  await db.query('SELECT 1 FROM users, investigators, analysis_results LIMIT 1');
  await db.query('SELECT content FROM evidence LIMIT 0'); // added by migration 013
  await db.query('SELECT 1 FROM case_reports LIMIT 0'); // added by migration 014
  await failInterruptedJobs(db);
  const server = createServer(createApp(config, { db }));

  server.on('error', (err) => {
    console.error(err.code === 'EADDRINUSE' ? `Port ${config.port} is already in use.` : `Server error: ${err.message}`);
    process.exit(1);
  });
  server.listen(config.port, () => {
    console.log(`DigiTrace backend (${config.nodeEnv}) on http://localhost:${config.port}${config.apiPrefix}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => db.end().finally(() => process.exit(0))));
} catch (err) {
  console.error(`Startup failed: ${err.message || err.code}`);
  if (['42P01', '42703'].includes(err.code)) console.error('Run "npm run migrate" first.');
  process.exit(1);
}
