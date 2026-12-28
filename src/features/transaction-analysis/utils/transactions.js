import { dayKey } from './format';

export const LEVELS = ['LOW', 'MEDIUM', 'HIGH'];
const DAY = 86400000;
const toMs = (key) => Date.parse(`${key}T00:00:00Z`);
const toKey = (ms) => new Date(ms).toISOString().slice(0, 10);

export const riskMap = (nodes = []) => new Map(nodes.map((n) => [n.id, n.riskLevel]));

export const totalAmount = (edges) => edges.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

export const EMPTY_FILTERS = { txn: '', account: '', from: '', to: '', risk: 'All', query: '' };

// Risk here is the level of the sender or receiver ACCOUNT, never of the transaction.
export function filterEdges(edges, risks, f) {
  const has = (value, q) => String(value).toLowerCase().includes(q.trim().toLowerCase());
  return edges.filter((e) => {
    if (f.txn && !has(e.id, f.txn)) return false;
    if (f.account && !has(e.source, f.account) && !has(e.target, f.account)) return false;
    if (f.query && ![e.id, e.source, e.target].some((v) => has(v, f.query))) return false;
    if (f.from || f.to) {
      const k = dayKey(e.timestamp);
      if (!k || (f.from && k < f.from) || (f.to && k > f.to)) return false;
    }
    if (f.risk !== 'All' && risks.get(e.source) !== f.risk && risks.get(e.target) !== f.risk) return false;
    return true;
  });
}

export const involves = (edge, risks, levels) =>
  levels.includes(risks.get(edge.source)) || levels.includes(risks.get(edge.target));

export const latestDay = (edges) =>
  edges.reduce((max, e) => {
    const k = dayKey(e.timestamp);
    return k && (!max || k > max) ? k : max;
  }, null);

// One point per day for the last `days` days, ending at `end`. Days with no transactions are real zeros.
export function dailySeries(edges, risks, days, end) {
  if (!end) return [];
  const start = toMs(end) - (days - 1) * DAY;
  const points = Array.from({ length: days }, (_, i) => ({ key: toKey(start + i * DAY), amount: 0, count: 0, high: 0 }));
  const index = new Map(points.map((p) => [p.key, p]));
  edges.forEach((e) => {
    const p = index.get(dayKey(e.timestamp));
    if (!p) return;
    p.amount += Number(e.amount) || 0;
    p.count += 1;
    if (involves(e, risks, ['HIGH'])) p.high += Number(e.amount) || 0;
  });
  return points;
}

// Groups by day, week or month depending on how much time the data covers.
export function volumeBuckets(edges) {
  const keys = edges.map((e) => dayKey(e.timestamp)).filter(Boolean).sort();
  if (!keys.length) return { unit: 'day', buckets: [] };
  const span = (toMs(keys[keys.length - 1]) - toMs(keys[0])) / DAY + 1;
  const unit = span <= 14 ? 'day' : span <= 84 ? 'week' : 'month';
  const bucketOf = (k) => {
    if (unit === 'day') return k;
    if (unit === 'month') return k.slice(0, 7);
    const ms = toMs(k);
    return toKey(ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY); // Monday
  };
  const map = new Map();
  edges.forEach((e) => {
    const k = dayKey(e.timestamp);
    if (!k) return;
    const b = bucketOf(k);
    map.set(b, (map.get(b) || 0) + (Number(e.amount) || 0));
  });
  return { unit, buckets: [...map].sort().slice(-10).map(([key, amount]) => ({ key, amount })) };
}

export function riskDistribution(nodes = []) {
  const counts = { LOW: 0, MEDIUM: 0, HIGH: 0 };
  nodes.forEach((n) => { if (n.riskLevel in counts) counts[n.riskLevel] += 1; });
  const total = counts.LOW + counts.MEDIUM + counts.HIGH;
  return {
    total,
    unknown: nodes.length - total,
    items: LEVELS.map((level) => ({ level, count: counts[level], percent: total ? (counts[level] * 100) / total : 0 })),
  };
}
