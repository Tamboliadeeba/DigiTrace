import { useState } from 'react';
import TransactionAnalysisHeader from '../transaction-analysis/components/TransactionAnalysisHeader';
import { NotificationsProvider, useNotifications } from '../transaction-analysis/hooks/useNotifications';
import logo from '../transaction-analysis/assets/logo.png';
import '../transaction-analysis/styles.css';
import './styles.css';
import AlertsHeroBanner from './components/AlertsHeroBanner';
import NotificationStatisticsCards from './components/NotificationStatisticsCards';
import AlertFilterToolbar from './components/AlertFilterToolbar';
import RecentAlertsList from './components/RecentAlertsList';
import AlertSummaryPanel from './components/AlertSummaryPanel';
import NotificationDetailsModal from './components/NotificationDetailsModal';
import CaseModal from './components/CaseModal';
import { capabilities, EMPTY_FILTERS, filterAlerts } from './utils/alerts';

function Content({ onToggleSidebar }) {
  const { items, error, loadError, busy, markMany, reload } = useNotifications();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [checked, setChecked] = useState(() => new Set());
  const [openId, setOpenId] = useState(null);
  const [caseId, setCaseId] = useState(null);
  const [result, setResult] = useState('');
  const [marking, setMarking] = useState(false);

  const all = items || [];
  const can = capabilities(all);
  // Newest first when timestamps exist; otherwise keep the server's order.
  const visible = filterAlerts(all, filters);
  if (can.date) visible.sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
  const selected = all.filter((n) => checked.has(n.id));
  const opened = all.find((n) => n.id === openId);

  const report = ({ done, failed }) => {
    setResult([
      done.length && `${done.length} notification${done.length === 1 ? '' : 's'} marked as read.`,
      failed.length && `${failed.length} failed and stayed unread: ${failed[0].message}`,
    ].filter(Boolean).join(' '));
    setChecked((s) => new Set([...s].filter((id) => !done.includes(id))));
    if (failed.length) reload();
  };

  const mark = async (ids) => {
    setResult('');
    setMarking(true);
    try { report(await markMany(ids)); } finally { setMarking(false); }
  };

  const markAll = async () => {
    setResult('');
    setMarking(true);
    try {
      const fresh = await reload(); // current list from the server
      if (!fresh) { setResult('Could not fetch the current list, so nothing was changed.'); return; }
      report(await markMany(fresh.filter((n) => !n.read).map((n) => n.id)));
    } finally {
      setMarking(false);
    }
  };

  const viewCase = (id) => { setOpenId(null); setCaseId(id); };
  const check = (id) => setChecked((s) => {
    const next = new Set(s);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const emptyText = items === null ? (loadError ? 'Notifications are unavailable.' : 'Loading notifications…')
    : !all.length ? 'You have no notifications.' : 'No notifications match the current filters.';

  return (
    <div className="dt-page">
      <TransactionAnalysisHeader title="Alerts & Notifications" query={filters.query} onToggleSidebar={onToggleSidebar}
        onSearch={(query) => setFilters((f) => ({ ...f, query }))} />
      <main className="dt-main">
        <AlertsHeroBanner />
        <NotificationStatisticsCards items={items} hasSeverity={can.severity} loading={items === null && !loadError} />
        <AlertFilterToolbar filters={filters} onChange={setFilters} can={can} />
        {loadError && (
          <p className="dt-warn al-banner" role="alert">
            {loadError} <button className="dt-link" onClick={() => reload()}>Retry</button>
          </p>
        )}
        {result && <p className="al-banner" role="status">{result}</p>}
        <div className="al-grid">
          <RecentAlertsList alerts={visible} checked={checked} onCheck={check} onOpen={setOpenId}
            emptyText={emptyText} resetKey={JSON.stringify(filters)} />
          <AlertSummaryPanel items={items} hasSeverity={can.severity} selected={selected}
            busy={marking || busy.size > 0} onMarkSelected={mark} onMarkAll={markAll} onViewCase={viewCase} />
        </div>
        <footer className="dt-card dt-footer al-footer">
          <img src={logo} alt="" /><b>Digi<span>Trace</span></b><em>Uncover. Investigate. Prevent.</em><hr />
        </footer>
      </main>
      {opened && (
        <NotificationDetailsModal alert={opened} busy={busy.has(opened.id)} error={error}
          onMarkRead={mark} onViewCase={viewCase} onClose={() => setOpenId(null)} />
      )}
      {caseId && <CaseModal caseId={caseId} onClose={() => setCaseId(null)} />}
    </div>
  );
}

export default function AlertsNotificationsPage(props) {
  return (
    <NotificationsProvider>
      <Content {...props} />
    </NotificationsProvider>
  );
}
