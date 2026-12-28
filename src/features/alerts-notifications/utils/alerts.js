// The contract returns only { id, message, read }. Everything else below is OPTIONAL:
// it is used only if the backend actually sends it, and is never guessed from the message.
import { AlertTriangle, Bell, ChartColumn, Network, ShieldCheck, UserPlus } from 'lucide-react';
import { dayKey } from '../../transaction-analysis/utils/format';

export const TYPES = {
  HIGH_RISK_ACCOUNT: ['High-Risk Account Detected', AlertTriangle],
  SUSPICIOUS_NETWORK: ['Suspicious Network Identified', Network],
  UNUSUAL_TRANSACTION: ['Unusual Transaction Activity', ChartColumn],
  CASE_ASSIGNED: ['New Case Assigned', UserPlus],
  RISK_SCORE_UPDATED: ['Risk Score Updated', ShieldCheck],
};

export const typeInfo = (n) => TYPES[n.type] || [n.type ? String(n.type).replace(/_/g, ' ') : 'Notification', Bell];

const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'INFO'];
export const severityOf = (n) => {
  const s = String(n.severity || '').toUpperCase();
  return SEVERITIES.includes(s) ? s : null;
};

export const capabilities = (items) => ({
  severity: items.some(severityOf),
  status: items.some((n) => n.status),
  type: items.some((n) => n.type),
  date: items.some((n) => n.createdAt),
  caseId: items.some((n) => n.caseId),
});

export const EMPTY_FILTERS = { view: 'all', type: '', date: '', from: '', to: '', query: '' };

export function filterAlerts(items, f, now = new Date()) {
  const today = dayKey(now.toISOString());
  const daysAgo = (d) => dayKey(new Date(now.getTime() - d * 86400000).toISOString());
  let from = '';
  let to = '';
  if (f.date === 'today') { from = today; to = today; }
  if (f.date === '7') { from = daysAgo(6); to = today; }
  if (f.date === '30') { from = daysAgo(29); to = today; }
  if (f.date === 'custom') { from = f.from; to = f.to; }
  const q = f.query.trim().toLowerCase();

  return items.filter((n) => {
    if (f.view === 'unread' && n.read) return false;
    if (f.view === 'critical' && severityOf(n) !== 'CRITICAL') return false;
    if (f.view === 'resolved' && String(n.status).toUpperCase() !== 'RESOLVED') return false;
    if (f.type && n.type !== f.type) return false;
    if (from || to) {
      const k = dayKey(n.createdAt);
      if (!k || (from && k < from) || (to && k > to)) return false;
    }
    return !q || [n.message, n.caseId].some((v) => v && String(v).toLowerCase().includes(q));
  });
}

export function summarise(items) {
  const count = (...levels) => items.filter((n) => levels.includes(severityOf(n))).length;
  const rows = [
    { key: 'high', label: 'High Priority', count: count('CRITICAL', 'HIGH') },
    { key: 'medium', label: 'Medium Priority', count: count('MEDIUM') },
    { key: 'info', label: 'Informational Alerts', count: count('INFO') },
  ];
  const classified = rows.reduce((s, r) => s + r.count, 0);
  return {
    rows: rows.map((r) => ({ ...r, percent: items.length ? (r.count * 100) / items.length : 0 })),
    unclassified: items.length - classified,
  };
}
