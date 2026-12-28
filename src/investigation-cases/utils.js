export const DASH = '—';

export function formatDate(value, withTime = false) {
  if (!value) return DASH;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return DASH;
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    ...(withTime && { hour: '2-digit', minute: '2-digit', hour12: true }),
  });
}

export function riskLevel(score) {
  if (typeof score !== 'number') return null;
  if (score >= 70) return 'HIGH';
  if (score >= 40) return 'MEDIUM';
  return 'LOW';
}

export const sortHistory = (history = []) =>
  [...history].sort((a, b) => new Date(a.at) - new Date(b.at));

// Fills only what the backend history really tells us. Assignment is never guessed.
export function summarise(details) {
  const history = sortHistory(details.history);
  return {
    ...details,
    history,
    createdAt: details.createdAt || history.find((h) => h.action === 'CASE_CREATED')?.at,
    updatedAt: details.updatedAt || history[history.length - 1]?.at,
  };
}

const isoDay = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dateRange({ range, from, to }) {
  if (range === 'custom') return { startDate: from, endDate: to };
  if (!range) return { startDate: '', endDate: '' };
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (Number(range) - 1));
  return { startDate: isoDay(start), endDate: isoDay(end) };
}
