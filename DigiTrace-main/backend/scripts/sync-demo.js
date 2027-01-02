// npm run check-links  : shows which transaction and suspect each complaint matches (changes nothing).
// npm run sync-demo    : first points old [DEMO] complaints at real IDs, then shows the same list.
// Safe to run again. Nothing is deleted and real complaints are not changed.
import { readFile } from 'node:fs/promises';
import { loadConfig } from '../src/config/env.js';
import { createPool } from '../src/database/pool.js';
import { matchComplaint } from '../src/services/cases.js';

const pool = createPool(loadConfig().databaseUrl);
try {
  if (!process.argv.includes('--check')) {
    await pool.query(await readFile(new URL('../../samples/fix-demo-complaints.sql', import.meta.url), 'utf8'));
  }
  const { rows } = await pool.query('SELECT complaint_id FROM complaints ORDER BY id');
  for (const { complaint_id: id } of rows) {
    const { complaintTransactionId: ref, match } = await matchComplaint(pool, id);
    console.log(match
      ? `${id}  ${ref} -> ${match.datasetId}, suspect ${match.suspectAccount}${match.amountMatches ? '' : '  (amount differs)'}`
      : `${id}  ${ref || '(no transaction ID)'} -> NOT FOUND in any dataset`);
  }
  if (!rows.length) console.log('No complaints yet.');
} finally {
  await pool.end();
}
