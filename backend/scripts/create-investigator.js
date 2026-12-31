// Adds an investigator. Run on a trusted machine: npm run create-investigator
// The password is typed at a hidden prompt, never passed as an argument.
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { loadConfig } from '../src/config/env.js';
import { createPool } from '../src/database/pool.js';
import { createInvestigator } from '../src/services/auth.js';

let hidden = false;
const output = new Writable({ write(chunk, encoding, done) { if (!hidden) process.stdout.write(chunk, encoding); done(); } });
const reader = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const lines = reader[Symbol.asyncIterator]();
async function ask(label, secret = false) {
  process.stdout.write(label);
  hidden = secret;
  const { value = '' } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  return value;
}

let db;
try {
  db = createPool(loadConfig().databaseUrl);
  const investigatorId = await ask('Investigator ID: ');
  const name = await ask('Full name: ');
  const password = await ask('Password (hidden): ', true);
  if (password !== await ask('Repeat password: ', true)) throw new Error('Passwords do not match.');
  console.log(`Created investigator ${await createInvestigator(db, { investigatorId, name, password })}.`);
} catch (err) {
  console.error(`Not created: ${err.message || err.code}`);
  process.exitCode = 1;
} finally {
  reader.close();
  await db?.end();
}
