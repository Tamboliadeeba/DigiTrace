import { readFile } from 'node:fs/promises';

const DIR = new URL('./migrations/', import.meta.url);

// Undoes the newest applied migration. Refuses if any of its tables holds data.
export async function rollback(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(727001)');
    const name = (await client.query('SELECT name FROM schema_migrations ORDER BY name DESC LIMIT 1')).rows[0]?.name;
    if (!name || name.startsWith('001_')) throw new Error('Nothing to roll back. The account tables are never dropped.');
    const up = await readFile(new URL(name, DIR), 'utf8');
    for (const [, table] of up.matchAll(/^CREATE TABLE (\w+)/gm)) {
      await client.query(`LOCK TABLE ${table} IN ACCESS EXCLUSIVE MODE`);
      if ((await client.query(`SELECT 1 FROM ${table} LIMIT 1`)).rowCount) {
        throw new Error(`Not rolled back: ${table} contains data.`);
      }
    }
    await client.query(await readFile(new URL(`down/${name}`, DIR), 'utf8'));
    await client.query('DELETE FROM schema_migrations WHERE name = $1', [name]);
    await client.query('COMMIT');
    return name;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
