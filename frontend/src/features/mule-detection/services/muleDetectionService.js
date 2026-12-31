/* Pure calculations over real API data. Nothing here creates scores or classifications. */

// One pass over the graph edges. Each transaction is counted once per account.
export function buildActivity(graph) {
  const byAccount = new Map();
  const seen = new Set();
  const entry = (acc) => {
    if (!byAccount.has(acc)) byAccount.set(acc, { count: 0, volume: 0, peers: new Set(), edges: [] });
    return byAccount.get(acc);
  };
  (graph?.edges || []).forEach((e) => {
    if (seen.has(e.id)) return;
    seen.add(e.id);
    new Set([e.source, e.target]).forEach((acc) => {
      const a = entry(acc);
      a.count += 1;
      a.volume += Number(e.amount) || 0;
      a.edges.push(e);
      const peer = e.source === acc ? e.target : e.source;
      if (peer !== acc) a.peers.add(peer);
    });
  });
  return byAccount;
}

export const INDICATORS = [
  { key: 'frequency', label: 'Unusual Transaction Frequency', icon: 'bars',
    match: /frequen|\b\d+\s+transactions?\b|high number of transactions|burst/i },
  { key: 'rapid', label: 'Rapid Fund Movement', icon: 'swap',
    match: /rapid|quick|immediate|within\s+\d+\s*(sec|min|hour)/i },
  { key: 'activity', label: 'Unusual Account Activity', icon: 'warning',
    match: /unusual|abnormal|sudden|dormant|spike/i },
  { key: 'connections', label: 'Multiple Account Connections', icon: 'link',
    match: /(multiple|many|several|\d+)\s+(different\s+|unique\s+)?(accounts|senders|recipients|beneficiaries)|fan[- ]?(in|out)/i },
  { key: 'pattern', label: 'Irregular Transaction Patterns', icon: 'file',
    match: /pattern|irregular|circular|round[- ]?trip|layering|structur|split/i },
];

// Text match only: an indicator is "supported" when a backend reason mentions it.
export const matchIndicators = (reasons = []) =>
  INDICATORS.map((i) => ({ ...i, reasons: reasons.filter((r) => i.match.test(r)) }));

export function formatMoney(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return 'Not available';
  const n = Number(value);
  const short = (x) => Number(x.toFixed(2)).toString();
  if (n >= 1e7) return `₹${short(n / 1e7)} Crore`;
  if (n >= 1e5) return `₹${short(n / 1e5)} ${n === 1e5 ? 'Lakh' : 'Lakhs'}`;
  return `₹${n.toLocaleString('en-IN')}`;
}

export const formatTime = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'Not available'
    : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};
