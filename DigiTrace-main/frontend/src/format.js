export const money = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN')}`);
export const date = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const dateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const ago = (d) => {
  if (!d) return '';
  const min = Math.max(0, Math.round((Date.now() - new Date(d)) / 6e4));
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.floor(min / 60)} h ago`;
  return `${Math.floor(min / 1440)} d ago`;
};
export const fileSize = (b) => (b == null ? '—' : b < 1048576 ? `${Math.ceil(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);
export const label = (s) => (s ? s.toLowerCase().replace(/_/g, ' ').replace(/(^| )\w/g, (c) => c.toUpperCase()) : '—');
export const csv = (name, rows) => {
  // A leading = + - @ would be run as a formula by Excel, so it is escaped.
  const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  save(new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }), name);
};
export function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
