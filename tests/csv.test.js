// Parser and validation tests. No database needed.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseCsv } from '../src/csv/parseCsv.js';
import { checkDataset, readTransactions } from '../src/validators/dataset.js';

const HEADER = 'transaction_id,from_account,to_account,amount,timestamp';
const ROW = 'TXN001,ACC_A,ACC_B,20000,2026-12-20T10:30:00+05:30';
const csv = (...rows) => [HEADER, ...rows].join('\n');

describe('dataset CSV', () => {
  let dir, n = 0;
  before(async () => { dir = await mkdtemp(join(tmpdir(), 'csv-')); });
  after(() => rm(dir, { recursive: true, force: true }));
  const file = async (content) => {
    const path = join(dir, `${n += 1}.csv`);
    await writeFile(path, content);
    return path;
  };
  const all = async (iterable) => { const out = []; for await (const x of iterable) out.push(x); return out; };
  const rejects = async (content, pattern, status = 400) =>
    assert.rejects(checkDataset(await file(content)), (err) => err.status === status && pattern.test(err.message), String(pattern));

  test('parses quotes, commas, line breaks, CRLF and a byte order mark', async () => {
    const records = await all(parseCsv(await file('\uFEFFa,b,c\r\n"1,5","say ""hi""","two\nlines"\r\nx,,')));
    assert.deepEqual(records, [['a', 'b', 'c'], ['1,5', 'say "hi"', 'two\nlines'], ['x', '', '']]);
  });

  test('accepts a valid file, any column order, extra columns and trailing blank lines', async () => {
    const path = await file('amount,timestamp,to_account,from_account,transaction_id,type,note\n'
      + '"10.50",2026-12-20T10:35:00Z,ACC_B,ACC_A,T1,upi,"a, b"\n5,2026-12-19T10:00:00+05:30,ACC_C,ACC_B,T2,,\n\n,,,,,,\n');
    const { rows, accounts } = await checkDataset(path);
    assert.equal(rows, 2);
    assert.deepEqual(accounts.get('ACC_B'), { first: '2026-12-19T10:00:00+05:30', last: '2026-12-20T10:35:00Z' });
    assert.equal((await all(readTransactions(path)))[0].type, 'UPI');
  });

  test('rejects empty files and missing or repeated columns', async () => {
    await rejects('', /empty/);
    await rejects(HEADER + '\n', /no transactions/);
    await rejects('transaction_id,from_account,amount\nT1,A,1', /to_account, timestamp/);
    await rejects(HEADER.replaceAll(',', ';'), /Missing required columns/);
    await rejects(`${HEADER},amount\n${ROW},1`, /more than once/);
  });

  test('rejects bad values with the row number', async () => {
    const bad = (column, value) => { const v = ROW.split(','); v[column] = value; return csv(v.join(',')); };
    for (const column of [0, 1, 2, 3, 4]) await rejects(bad(column, ''), /Row 2: \w+ is missing/);
    for (const column of [0, 1]) await rejects(bad(column, '=SUM(A1)'), /is invalid/);
    for (const amount of ['0', '-5', 'abc', '1e3', '"20,000"', '1.234']) await rejects(bad(3, amount), /Row 2: amount/);
    for (const time of ['20-12-2026', '2026-02-30T10:00:00Z', '2026-12-20T25:00:00Z', '2026-12-20T10:30:00']) {
      await rejects(bad(4, time), /Row 2: timestamp/);
    }
    await rejects(csv(ROW, ROW), /Row 3: .*repeated/);
    await rejects(csv(ROW, '', ROW.replace('TXN001', 'TXN002')), /Row 3: the row is empty/);
    await rejects(csv('T1,A,B'), /expected 5 values but found 3/);
  });

  test('stops after five errors', async () => {
    await assert.rejects(checkDataset(await file(csv(...Array(50).fill('x')))), (err) => err.message.split('; ').length === 5);
  });

  test('rejects malformed CSV and binary content', async () => {
    await rejects(csv('"T1,A,B,1,x'), /never closed/);
    await rejects(csv('T"1,A,B,1,x'), /quote inside/);
    await rejects(csv('"T1"x,A,B,1,x'), /after a closing quote/);
    await rejects(csv(`"${'x'.repeat(5000)}`), /too long/);
    await rejects(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0xff, 0x00]), /UTF-8/, 415);
    await rejects(csv(ROW) + '\u0000', /UTF-8/, 415);
  });
});
