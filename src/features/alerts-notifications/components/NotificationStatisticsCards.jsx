import { FileText, Mail, TriangleAlert } from 'lucide-react';
import { severityOf } from '../utils/alerts';

export default function NotificationStatisticsCards({ items, hasSeverity, loading }) {
  const cards = [
    { label: 'Total Alerts', value: items?.length, Icon: FileText },
    { label: 'Unread Alerts', value: items?.filter((n) => !n.read).length, Icon: Mail },
    {
      label: 'Critical Alerts', Icon: TriangleAlert, gold: true,
      value: items && hasSeverity ? items.filter((n) => severityOf(n) === 'CRITICAL').length : undefined,
      note: items && !hasSeverity ? 'Unavailable: no severity data' : '',
    },
  ];
  return (
    <section className="dt-stats al-stats">
      {cards.map(({ label, value, Icon, gold, note }) => (
        <div key={label} className={`dt-card dt-stat ${gold ? 'gold' : ''}`}>
          <Icon size={52} strokeWidth={1.7} className={gold ? 'dt-gold' : 'dt-cyan'} />
          <div>
            <strong>{loading ? <span className="dt-skeleton" /> : value ?? '—'}</strong>
            <span>{label}</span>
            {note && <small>{note}</small>}
          </div>
          {/* decoration only, not a data series */}
          <svg className="dt-spark" viewBox="0 0 120 50" aria-hidden="true">
            <path d="M0 46 L18 36 L30 40 L48 26 L64 30 L80 18 L94 22 L120 2" />
          </svg>
        </div>
      ))}
    </section>
  );
}
