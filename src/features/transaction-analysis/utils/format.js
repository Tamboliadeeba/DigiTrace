import { getPrefs } from '../../shared/preferences';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const num = new Intl.NumberFormat('en-IN');
const cache = new Map();

// Date parts in the investigator's chosen time zone.
function parts(ts) {
  const { timeZone } = getPrefs();
  if (!cache.has(timeZone)) {
    cache.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h12',
    }));
  }
  return Object.fromEntries(cache.get(timeZone).formatToParts(new Date(ts)).map((p) => [p.type, p.value]));
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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
export function dayKey(ts) { // YYYY-MM-DD
  if (!valid(ts)) return null;
  const p = parts(ts);
  return `${p.year}-${p.month}-${p.day}`;
}
export function date(ts) {
  if (!valid(ts)) return '—';
  const p = parts(ts);
  return {
    'DD MMM YYYY': `${p.day} ${MONTHS[p.month - 1]} ${p.year}`,
    'DD/MM/YYYY': `${p.day}/${p.month}/${p.year}`,
    'MM/DD/YYYY': `${p.month}/${p.day}/${p.year}`,
    'YYYY-MM-DD': `${p.year}-${p.month}-${p.day}`,
  }[getPrefs().dateFormat];
}
export function time(ts) {
  if (!valid(ts)) return '—';
  const p = parts(ts);
  return `${p.hour}:${p.minute} ${p.dayPeriod}`;
}
export const dateTime = (ts) => (valid(ts) ? `${date(ts)}, ${time(ts)}` : '—');
export const shortDay = (key) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short' });
