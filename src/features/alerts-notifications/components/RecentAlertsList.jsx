import { useEffect, useState } from 'react';
import { Bell, Clock } from 'lucide-react';
import CardHeader from '../../transaction-analysis/components/CardHeader';
import { date, time } from '../../transaction-analysis/utils/format';
import { severityOf, typeInfo } from '../utils/alerts';
import { getPrefs } from '../../shared/preferences';
import AlertPriorityBadge from './AlertPriorityBadge';


export default function RecentAlertsList({ alerts, checked, onCheck, onOpen, emptyText, resetKey }) {
  const PAGE = getPrefs().rowsPerPage;
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [resetKey]);
  const pages = Math.max(1, Math.ceil(alerts.length / PAGE));
  const current = Math.min(page, pages - 1);

  return (
    <section className="dt-card al-list">
      <CardHeader Icon={Bell} title="Recent Alerts" />
      {!alerts.length ? <div className="dt-empty">{emptyText}</div> : (
        <ul>
          {alerts.slice(current * PAGE, (current + 1) * PAGE).map((n) => {
            const [title, Icon] = typeInfo(n);
            const urgent = ['CRITICAL', 'HIGH'].includes(severityOf(n));
            return (
              <li key={n.id} className={n.read ? 'read' : 'unread'}>
                <input type="checkbox" checked={checked.has(n.id)} onChange={() => onCheck(n.id)}
                  aria-label={`Select notification ${n.id}`} />
                <button className="al-row" onClick={() => onOpen(n.id)}>
                  <Icon size={36} strokeWidth={1.7} className={urgent ? 'dt-gold' : 'dt-cyan'} />
                  <span className="al-text">
                    <b>{title}{!n.read && <i aria-label="unread" />}</b>
                    <span>{n.message}</span>
                  </span>
                  <span className="al-case">{n.caseId && <>Case ID:<br />{n.caseId}</>}</span>
                  <span className="al-when">
                    {n.createdAt && <><Clock size={18} /><span>{date(n.createdAt)},<br />{time(n.createdAt)}</span></>}
                  </span>
                  <AlertPriorityBadge alert={n} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && (
        <div className="dt-pager">
          <span>{alerts.length} alerts</span>
          <button className="dt-range" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
          <span>Page {current + 1} of {pages}</span>
          <button className="dt-range" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
        </div>
      )}
    </section>
  );
}
