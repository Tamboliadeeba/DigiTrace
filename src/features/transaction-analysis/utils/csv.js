export const REQUIRED_COLUMNS = ['transaction_id', 'from_account', 'to_account', 'amount', 'timestamp'];

// Quick browser-side check. The backend remains the authority on data validity.
export async function validateCsv(file) {
  if (!/\.csv$/i.test(file.name)) return 'Only .csv files are accepted.';
  const head = await file.slice(0, 65536).text();
  const lines = head.replace(/^\uFEFF/, '').split(/\r?\n/);
  const columns = lines[0].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
  const missing = REQUIRED_COLUMNS.filter((c) => !columns.includes(c));
  if (missing.length) return `Missing column(s): ${missing.join(', ')}`;
  if (!lines.slice(1).some((l) => l.trim())) return 'The file has no data rows.';
  return null;
}
