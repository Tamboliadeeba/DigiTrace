// Small streaming CSV reader (RFC 4180): quoted fields, "" escapes, commas and line breaks inside quotes.
import { createReadStream } from 'node:fs';
import { AppError } from '../utils/AppError.js';

const MAX_FIELD = 1000;
const MAX_COLUMNS = 50;

const notText = () => new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'The file is not a UTF-8 text CSV.');

// Yields one array of fields per record. Only the current record is kept in memory.
export async function* parseCsv(path) {
  const decoder = new TextDecoder('utf-8', { fatal: true }); // also drops a byte order mark
  const decode = (chunk) => {
    try { return chunk ? decoder.decode(chunk, { stream: true }) : decoder.decode(); } catch { throw notText(); }
  };
  let record = [], field = '', state = 'start', skipLineFeed = false, number = 1;
  const malformed = (why) => new AppError(400, 'MALFORMED_CSV', `Row ${number}: ${why}.`);
  const endField = () => {
    if (record.length >= MAX_COLUMNS) throw malformed('too many columns');
    record.push(field);
    field = '';
    state = 'start';
  };
  const add = (ch) => {
    if (field.length >= MAX_FIELD) throw malformed('a value is too long (check for an unclosed quote)');
    field += ch;
  };

  function* read(text) {
    for (const ch of text) {
      if (ch === '\u0000') throw notText();
      if (skipLineFeed) {
        skipLineFeed = false;
        if (ch === '\n') continue;
      }
      if (state === 'quoted') {
        if (ch === '"') state = 'quote'; else add(ch);
      } else if (state === 'quote' && ch === '"') {
        add('"');
        state = 'quoted';
      } else if (ch === ',') {
        endField();
      } else if (ch === '\n' || ch === '\r') {
        skipLineFeed = ch === '\r';
        endField();
        yield record;
        record = [];
        number += 1;
      } else if (state === 'quote') {
        throw malformed('unexpected text after a closing quote');
      } else if (ch === '"') {
        if (state !== 'start') throw malformed('unexpected quote inside a value');
        state = 'quoted';
      } else {
        add(ch);
        state = 'plain';
      }
    }
  }

  for await (const chunk of createReadStream(path)) yield* read(decode(chunk));
  yield* read(decode());
  if (state === 'quoted') throw malformed('a quoted value is never closed');
  // The last line may have no line break.
  if (record.length || state !== 'start') {
    endField();
    yield record;
  }
}
