// The only parts of a report an investigator may change. Everything else is read-only.
import { AppError } from '../utils/AppError.js';

// [request name, database column, label, most characters]
export const REPORT_FIELDS = [
  ['title', 'title', 'Report title', 150],
  ['findings', 'findings', 'Investigation findings', 5000],
  ['reasons', 'reasons', 'Reason for suspicion', 5000],
  ['remarks', 'remarks', 'Investigator remarks', 5000],
  ['recommendedAction', 'recommended_action', 'Recommended action', 5000],
  ['conclusion', 'conclusion', 'Investigation conclusion', 5000],
];

const invalid = (message) => new AppError(400, 'VALIDATION_ERROR', message);

// Line breaks and tabs stay; other control characters are removed. The text is stored
// as typed otherwise: React and the PDF writer never treat it as markup.
const clean = (value) => value.normalize('NFC').replace(/\r\n?/g, '\n')
  .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '').trim();

// Returns { version, changes }. `changes` holds only the fields that were sent.
export function readReportEdit(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Send the report fields to save.');
  const { version, ...sent } = body;
  if (!Number.isInteger(version) || version < 0) throw invalid('version is required.');
  const unknown = Object.keys(sent).find((key) => !REPORT_FIELDS.some(([name]) => name === key));
  if (unknown !== undefined) throw invalid(`${unknown.slice(0, 50)} cannot be edited.`);
  const changes = {};
  for (const [name, , label, max] of REPORT_FIELDS) {
    if (!(name in sent)) continue;
    if (typeof sent[name] !== 'string') throw invalid(`${label} must be text.`);
    const value = clean(sent[name]);
    if (value.length > max) throw invalid(`${label} can be up to ${max} characters.`);
    changes[name] = name === 'title' ? value.replace(/\s+/g, ' ') : value;
  }
  if (!Object.keys(changes).length) throw invalid('There is nothing to save.');
  return { version, changes };
}
