import { parseCsv } from '../csv/parseCsv.js';
import { AppError } from '../utils/AppError.js';

export const REQUIRED_COLUMNS = ['transaction_id', 'from_account', 'to_account', 'amount', 'timestamp'];
const PAYMENT_TYPES = ['UPI', 'IMPS', 'NEFT', 'RTGS'];
const ID = /^[A-Za-z0-9][A-Za-z0-9._@:/-]{0,99}$/;
const AMOUNT = /^\d{1,12}(\.\d{1,2})?$/;
const TIME = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,6})?)?(Z|[+-](0\d|1[0-4]):[0-5]\d)$/;
const MAX_ERRORS = 5;

const invalid = (message) => new AppError(400, 'INVALID_DATASET', message);

function isTimestamp(value) {
  const day = TIME.exec(value)?.[1];
  if (!day || day < '1900-01-01') return false;
  const date = new Date(`${day}T00:00:00Z`);
  // The round trip rejects dates such as 2026-02-30.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

function columns(header) {
  const names = header.map((name) => name.trim().toLowerCase());
  const missing = REQUIRED_COLUMNS.filter((name) => !names.includes(name));
  if (missing.length) throw invalid(`Missing required columns: ${missing.join(', ')}. The file must be comma-separated with a header row.`);
  const repeated = names.find((name, i) => name && names.indexOf(name) !== i);
  if (repeated) throw invalid(`Column "${repeated}" appears more than once.`);
  return { count: names.length, index: Object.fromEntries(names.map((name, i) => [name, i])) };
}

function problems(t) {
  const found = [];
  for (const [label, value] of [['transaction_id', t.id], ['from_account', t.from], ['to_account', t.to]]) {
    if (!value) found.push(`${label} is missing`);
    else if (!ID.test(value)) found.push(`${label} is invalid (up to 100 letters, numbers or . _ @ : / -)`);
  }
  if (!t.amount) found.push('amount is missing');
  else if (!AMOUNT.test(t.amount) || !(Number(t.amount) > 0)) found.push('amount must be a number above 0 with at most 2 decimals, without commas or symbols');
  if (!t.timestamp) found.push('timestamp is missing');
  else if (!isTimestamp(t.timestamp)) found.push('timestamp must look like 2026-12-20T10:30:00+05:30');
  if (t.type && !PAYMENT_TYPES.includes(t.type)) found.push(`type must be one of ${PAYMENT_TYPES.join(', ')}`);
  return found;
}

// Yields transactions. Throws with up to 5 row errors, so read to the end before trusting the file.
// Row numbers match a spreadsheet: the header is row 1.
export async function* readTransactions(path) {
  let header, number = 0, blankRow = 0, count = 0;
  const seen = new Set();
  const errors = [];
  const report = (message) => {
    errors.push(message);
    if (errors.length >= MAX_ERRORS) throw invalid(errors.join('; '));
  };

  for await (const record of parseCsv(path)) {
    number += 1;
    const blank = record.every((value) => !value.trim());
    if (!header) {
      if (blank) throw invalid('The first row must be the column names.');
      header = columns(record);
      continue;
    }
    // Blank lines at the very end are ignored.
    if (blank) { blankRow ||= number; continue; }
    if (blankRow) { report(`Row ${blankRow}: the row is empty`); blankRow = 0; }
    if (record.length !== header.count) {
      report(`Row ${number}: expected ${header.count} values but found ${record.length}`);
      continue;
    }
    const get = (name) => (record[header.index[name]] ?? '').trim();
    const t = {
      id: get('transaction_id'), from: get('from_account'), to: get('to_account'),
      amount: get('amount'), timestamp: get('timestamp'), type: get('type').toUpperCase() || null,
    };
    const found = problems(t);
    if (seen.has(t.id)) found.push(`transaction_id "${t.id}" is repeated`);
    if (t.id) seen.add(t.id);
    if (found.length) { report(`Row ${number}: ${found.join(', ')}`); continue; }
    count += 1;
    yield t;
  }
  if (!header) throw invalid('The file is empty.');
  if (errors.length) throw invalid(errors.join('; '));
  if (!count) throw invalid('The file has column names but no transactions.');
}

// First pass: checks the whole file and collects each account's first and last activity.
export async function checkDataset(path) {
  let rows = 0;
  const accounts = new Map();
  for await (const t of readTransactions(path)) {
    rows += 1;
    const time = Date.parse(t.timestamp);
    for (const ref of [t.from, t.to]) {
      const a = accounts.get(ref);
      if (!a) accounts.set(ref, { first: t.timestamp, last: t.timestamp });
      else if (time < Date.parse(a.first)) a.first = t.timestamp;
      else if (time > Date.parse(a.last)) a.last = t.timestamp;
    }
  }
  return { rows, accounts };
}
