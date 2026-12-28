import { severityOf } from '../utils/alerts';

export default function AlertPriorityBadge({ alert }) {
  const s = severityOf(alert);
  return <span className={`al-badge ${s || 'NONE'}`}>{s ? s[0] + s.slice(1).toLowerCase() : 'Notification'}</span>;
}
