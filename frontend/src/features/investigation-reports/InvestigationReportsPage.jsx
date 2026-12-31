import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../mule-detection/mule-detection.css';
import './investigation-reports.css';
import { ROUTES } from '../mule-detection/config';
import { getSession, clearSession } from '../mule-detection/services/session';
import { onAuthFailure } from '../mule-detection/services/apiClient';
import { useNotifications } from '../mule-detection/hooks/useNotifications';
import DigiTraceSidebar from '../mule-detection/components/shell/DigiTraceSidebar';
import Header from '../mule-detection/components/MuleDetectionHeader';
import Icon from '../mule-detection/components/Icon';
import ReportsHeroBanner from './components/ReportsHeroBanner';
import ReportStatisticsCards from './components/ReportStatisticsCards';
import GenerateReportForm from './components/GenerateReportForm';
import PreviouslyGeneratedReports from './components/PreviouslyGeneratedReports';
import RecentReportActivity from './components/RecentReportActivity';
import ReportPreview from './components/ReportPreview';
import ReportsFooter from './components/ReportsFooter';
import * as repo from './services/reportRepository';
import { buildReport } from './services/reportBuilder';
import { getCaseReportPdf, pdfName } from './services/casesService';
import { typeOf } from './services/reportTemplates';

const go = (path) => window.location.assign(path);

export default function InvestigationReportsPage({ onNavigate = go, showSidebar = true, showHeader = true }) {
  const session = useMemo(getSession, []);
  const who = session.investigatorId;
  const [history, setHistory] = useState(() => repo.load(who));
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState(null);
  const [downloading, setDownloading] = useState(null);
  const [toast, setToast] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const timer = useRef(null);
  const notify = useCallback((type, text) => {
    clearTimeout(timer.current);
    setToast({ type, text });
    timer.current = setTimeout(() => setToast(null), 6000);
  }, []);
  const logout = () => { clearSession(); onNavigate(ROUTES.login); };
  useEffect(() => { onAuthFailure(logout); return () => onAuthFailure(() => {}); }, [onNavigate]);
  const notifications = useNotifications();

  async function generate(params, onStage) {
    const report = await buildReport(params, onStage);
    const { compiledAt } = report;
    repo.addReport(who, { ...params, localId: `${Date.now()}`, generatedAt: compiledAt, generatedBy: who, status: 'COMPLETED' });
    setHistory(repo.addActivity(who, `${typeOf(params.type).label} draft generated for ${params.caseId}.`));
    setPreview(report);
    notify('success', 'Report draft generated.');
  }

  // Only the choices are stored, so viewing again rebuilds with current server data.
  async function view(row) {
    notify('info', 'Rebuilding the report from current server data…');
    try { setPreview(await buildReport(row, () => {})); setToast(null); }
    catch (e) { notify('error', e.message); }
  }

  async function download(caseId) {
    if (downloading) return;
    setDownloading(caseId);
    try {
      const url = URL.createObjectURL(await getCaseReportPdf(caseId));
      const a = Object.assign(document.createElement('a'), { href: url, download: pdfName(caseId) });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setHistory(repo.addActivity(who, `Case PDF downloaded for ${caseId}.`));
      notify('success', `${pdfName(caseId)} downloaded.`);
    } catch (e) {
      notify('error', e.status === 404 ? `The server has no PDF for case ${caseId}.` : e.message);
    } finally { setDownloading(null); }
  }

  const toggleSidebar = () => (window.matchMedia('(max-width: 900px)').matches ? setDrawer((d) => !d) : setCollapsed((c) => !c));

  return (
    <div className={`mdd rpt ${showSidebar ? 'with-sidebar' : ''} ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer' : ''} ${preview ? 'previewing' : ''}`}>
      {showSidebar && <DigiTraceSidebar active="reports" routes={ROUTES} unread={notifications.unread} onNavigate={onNavigate} onLogout={logout} />}
      {drawer && <div className="mdd-scrim" onClick={() => setDrawer(false)} />}
      <div className="mdd-main">
        {showHeader && (
          <Header title="Investigation Reports" session={session} notifications={notifications} search={search} onSearch={setSearch}
            onToggleSidebar={toggleSidebar} onNavigate={onNavigate} onLogout={logout} routes={ROUTES} notify={notify} />
        )}
        <main>
          <nav className="mdd-crumbs" aria-label="Breadcrumb">
            <button className="mdd-text-btn" onClick={() => onNavigate(ROUTES.home)}><Icon name="home" size={22} /> Home</button>
            <Icon name="right" size={14} className="sep" /><span>Investigation Reports</span>
          </nav>
          <ReportsHeroBanner />
          <ReportStatisticsCards />
          <GenerateReportForm onGenerate={generate} />
          <div className="rpt-split">
            <PreviouslyGeneratedReports reports={history.reports} search={search} downloading={downloading} onView={view} onDownload={download} />
            <RecentReportActivity activity={history.activity} />
          </div>
        </main>
        <ReportsFooter />
      </div>
      {preview && <ReportPreview report={preview} investigator={who} onClose={() => setPreview(null)} onDownload={download} downloading={downloading} />}
      {toast && <div className={`mdd-toast ${toast.type}`} role="status">{toast.text}</div>}
    </div>
  );
}
