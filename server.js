import { createServer } from 'node:http';
import { loadConfig } from './src/config/env.js';
import { createApp } from './src/app.js';

try {
  const config = loadConfig();
  const server = createServer(createApp(config));

  server.on('error', (err) => {
    console.error(err.code === 'EADDRINUSE' ? `Port ${config.port} is already in use.` : `Server error: ${err.message}`);
    process.exit(1);
  });
  server.listen(config.port, () => {
    console.log(`DigiTrace backend (${config.nodeEnv}) on http://localhost:${config.port}${config.apiPrefix}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
} catch (err) {
  console.error(`Startup failed: ${err.message}`);
  process.exit(1);
}
