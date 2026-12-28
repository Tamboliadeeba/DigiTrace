const TZ = 'Asia/Kolkata';
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const num = new Intl.NumberFormat('en-IN');
const dayKeyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const dateFmt = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: true });

export const money = (v) => (v == null ? '—' : inr.format(v));
export const count = (v) => (v == null ? '—' : num.format(v));
const trim = (v) => String(Number(v.toFixed(2)));
export function compactMoney(v) {
  if (v == null) return '—';
  if (v >= 1e7) return `₹${trim(v / 1e7)} Cr`;
  if (v >= 1e5) return `₹${trim(v / 1e5)} Lakhs`;
  return inr.format(v);
}
export function axisNumber(v) {
  if (v >= 1e7) return `${trim(v / 1e7)}Cr`;
  if (v >= 1e5) return `${trim(v / 1e5)}L`;
  if (v >= 1e3) return `${trim(v / 1e3)}K`;
  return trim(v);
}

const valid = (ts) => !Number.isNaN(Date.parse(ts));
export const dayKey = (ts) => (valid(ts) ? dayKeyFmt.format(new Date(ts)) : null); // YYYY-MM-DD in IST
export const date = (ts) => (valid(ts) ? dateFmt.format(new Date(ts)) : '—');
export const time = (ts) => (valid(ts) ? timeFmt.format(new Date(ts)).toUpperCase() : '—');
export const dateTime = (ts) => (valid(ts) ? `${date(ts)}, ${time(ts)}` : '—');
export const shortDay = (key) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short' });
