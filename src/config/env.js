import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// Always read backend/.env, whichever folder the command is run from.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const ENVIRONMENTS = ['development', 'test', 'production'];

export function loadConfig(source = process.env) {
  const nodeEnv = source.NODE_ENV || 'development';
  if (!ENVIRONMENTS.includes(nodeEnv)) throw new Error(`NODE_ENV must be one of: ${ENVIRONMENTS.join(', ')}`);

  const port = Number(source.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a number from 1 to 65535');

  const frontendOrigins = (source.FRONTEND_URL || 'http://localhost:5173').split(',').map((value) => {
    let url;
    try { url = new URL(value.trim()); } catch { url = null; }
    if (!url || !['http:', 'https:'].includes(url.protocol)) throw new Error('FRONTEND_URL must contain http(s) addresses');
    return url.origin;
  });

  const apiPrefix = (source.API_PREFIX || '/api').replace(/\/+$/, '');
  if (!apiPrefix.startsWith('/')) throw new Error('API_PREFIX must start with "/"');

  return Object.freeze({
    nodeEnv, port, frontendOrigins, apiPrefix,
    databaseUrl: source.DATABASE_URL || null, // Phase 03
    jwtSecret: source.JWT_SECRET || null,     // Phase 02
  });
}
