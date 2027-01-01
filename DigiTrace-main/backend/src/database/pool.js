import pg from 'pg';

export function createPool(connectionString, options = {}) {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000, ...options });
  // Without this, a dropped idle connection would crash the server.
  pool.on('error', (err) => console.error('Database connection error:', err.message));
  return pool;
}
