import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './mule-detection.css';
import { ROUTES } from './config';
import { getSession, clearSession } from './services/session';
import { onAuthFailure } from './services/apiClient';
import { buildActivity } from './services/muleDetectionService';
import { useDatasetAnalysis } from './hooks/useDatasetAnalysis';
import { useNotifications } from './hooks/useNotifications';
import { useAccountDetails } from './hooks/useAccountDetails';
import Icon from './components/Icon';
import DigiTraceSidebar from './components/shell/DigiTraceSidebar';
import MuleDetectionHeader from './components/MuleDetectionHeader';
import MuleDetectionHero from './components/MuleDetectionHero';
import DatasetAnalysisStatus from './components/DatasetAnalysisStatus';
import DetectionStatistics from './components/DetectionStatistics';
import DetectionEngine from './components/DetectionEngine';
import PotentialMuleAccounts from './components/PotentialMuleAccounts';
import SuspiciousBehaviourIndicators from './components/SuspiciousBehaviourIndicators';
import AccountInvestigationPreview from './components/AccountInvestigationPreview';
import AccountDetailsPanel from './components/AccountDetailsPanel';

const go = (path) => window.location.assign(path);

/* showSidebar / showHeader: set to false if your dashboard layout already renders them. */
export default function MuleAccountDetectionPage({ onNavigate = go, showSidebar = true, showHeader = true }) {
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState(null);
  const [panel, setPanel] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const session = useMemo(getSession, []);
  const toastTimer = useRef(null);
  const notify = useCallback((type, text) => {
    clearTimeout(toastTimer.current);
    setToast({ type, text });
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  }, []);
  const logout = () => { clearSession(); onNavigate(ROUTES.login); };
  useEffect(() => { onAuthFailure(logout); return () => onAuthFailure(() => {}); }, [onNavigate]);

  const notifications = useNotifications();
  const analysis = useDatasetAnalysis(notify);
  const { dataset, status, accounts, graph, loading, starting } = analysis;
  const activity = useMemo(() => buildActivity(graph), [graph]);

  // Preview follows the investigator's pick, otherwise the highest-scoring account.
  const selected = accounts?.some((a) => a.accountId === picked) ? picked : accounts?.[0]?.accountId || null;
  const details = useAccountDetails(dataset?.datasetId, accounts ? selected : null);
  const open = (accountId) => { setPicked(accountId); setPanel(accountId); };
  const network = (accountId) =>
    onNavigate(`${ROUTES.network}?${new URLSearchParams({ datasetId: dataset.datasetId, accountId })}`);
  const toggleSidebar = () => (window.matchMedia('(max-width: 900px)').matches
    ? setDrawer((d) => !d) : setCollapsed((c) => !c));
  const processing = status === 'PROCESSING' || starting;

  return (
    <div className={`mdd ${showSidebar ? 'with-sidebar' : ''} ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer' : ''}`}>
      {showSidebar && <DigiTraceSidebar routes={ROUTES} unread={notifications.unread} onNavigate={onNavigate} onLogout={logout} />}
      {drawer && <div className="mdd-scrim" onClick={() => setDrawer(false)} />}
      <div className="mdd-main">
        {showHeader && (
          <MuleDetectionHeader session={session} notifications={notifications} search={search} onSearch={setSearch}
            onToggleSidebar={toggleSidebar} onNavigate={onNavigate} onLogout={logout} routes={ROUTES} notify={notify} />
        )}
        <main>
          <nav className="mdd-crumbs" aria-label="Breadcrumb">
            <button className="mdd-text-btn" onClick={() => onNavigate(ROUTES.home)}><Icon name="home" size={22} /> Home</button>
            <Icon name="right" size={14} className="sep" /><span>Mule Account Detection</span>
          </nav>
          <MuleDetectionHero onRun={analysis.run} processing={processing} />
          <DatasetAnalysisStatus analysis={analysis} notify={notify} />
          <DetectionStatistics accounts={accounts} loading={loading} />
          <DetectionEngine status={status} />
          <div className="mdd-split">
            <PotentialMuleAccounts key={dataset?.datasetId} accounts={accounts} activity={activity} loading={loading}
              processing={processing} search={search} selectedId={selected} onSelect={setPicked} onView={open} />
            <SuspiciousBehaviourIndicators accountId={details.data?.accountId} reasons={details.data?.reasons} />
          </div>
          <AccountInvestigationPreview accountId={selected} details={details} activity={activity.get(selected)}
            onInvestigate={open} onNetwork={network} />
        </main>
      </div>
      {panel && accounts && (
        <AccountDetailsPanel datasetId={dataset.datasetId} accountId={panel} details={details} activity={activity.get(panel)}
          graph={graph} onClose={() => setPanel(null)} onOpenAccount={open} onNetwork={network} notify={notify} />
      )}
      {toast && <div className={`mdd-toast ${toast.type}`} role="status">{toast.text}</div>}
    </div>
  );
}
