import { ArrowRight, ChartColumn, Check, CircleCheck, SquareArrowOutUpRight } from 'lucide-react';
import CardHeader from '../../transaction-analysis/components/CardHeader';
import { summarise } from '../utils/alerts';

export default function AlertSummaryPanel({ items, hasSeverity, selected, busy, onMarkSelected, onMarkAll, onViewCase }) {
  const { rows, unclassified } = summarise(items || []);
  const selectedUnread = selected.filter((n) => !n.read);
  const one = selected.length === 1 ? selected[0] : null;
  const caseHint = !selected.length ? 'Tick one alert to view its case.'
    : !one ? 'Tick only one alert to view its case.'
      : !one.caseId ? 'No associated investigation case available.' : '';
  let offset = 0;

  return (
    <aside className="dt-card al-summary">
      <CardHeader Icon={ChartColumn} title="Alert Summary" />
      <div className="al-summary-body">
        <svg viewBox="0 0 42 42" className="al-donut" role="img" aria-label="Alert priority distribution">
          <circle cx="21" cy="21" r="15.9155" className="track" />
          {hasSeverity && rows.map((r) => {
            const arc = <circle key={r.key} cx="21" cy="21" r="15.9155" className={r.key}
              strokeDasharray={`${r.percent} ${100 - r.percent}`} strokeDashoffset={25 - offset} />;
            offset += r.percent;
            return arc;
          })}
          <text x="21" y="21.5" textAnchor="middle" className="big">{items ? items.length : '—'}</text>
          <text x="21" y="26.5" textAnchor="middle" className="sm">Total Alerts</text>
        </svg>

        {hasSeverity ? (
          <ul>
            {rows.map((r) => (
              <li key={r.key}><i className={r.key} />{r.label}<b>{r.count}<small>({r.percent.toFixed(1)}%)</small></b></li>
            ))}
            {unclassified > 0 && <li className="dt-muted">Unclassified<b>{unclassified}</b></li>}
          </ul>
        ) : (
          <p className="dt-muted al-note">
            Unread: <b>{items ? items.filter((n) => !n.read).length : '—'}</b><br />
            Priority distribution is unavailable because notifications carry no severity.
          </p>
        )}

        <button className="dt-btn al-action" disabled={!selectedUnread.length || busy}
          onClick={() => onMarkSelected(selectedUnread.map((n) => n.id))}>
          <Check size={18} /> Mark as Read{selectedUnread.length > 0 && ` (${selectedUnread.length})`}
        </button>
        <button className="dt-btn ghost al-action" disabled={!one?.caseId} onClick={() => onViewCase(one.caseId)}>
          <SquareArrowOutUpRight size={18} /> View Case <ArrowRight size={16} />
        </button>
        {caseHint && <p className="dt-caption">{caseHint}</p>}
        <button className="dt-btn ghost al-action" disabled={busy || !items?.some((n) => !n.read)} onClick={onMarkAll}>
          <CircleCheck size={18} /> {busy ? 'Marking…' : 'Mark All as Read'}
        </button>
      </div>
    </aside>
  );
}
