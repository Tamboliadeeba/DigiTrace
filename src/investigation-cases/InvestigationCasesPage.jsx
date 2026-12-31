import React, { useCallback, useEffect, useState } from 'react';
import './investigationCases.css';
import Banner from './components/Banner';
import StatCards from './components/StatCards';
import Filters from './components/Filters';
import CasesTable from './components/CasesTable';
import CaseDetailsPanel from './components/CaseDetailsPanel';
import CreateCaseModal from './components/CreateCaseModal';
import StatusModal from './components/StatusModal';
import DetailsModal from './components/DetailsModal';
import ReportModal from './components/ReportModal';
import Icon from './components/Icons';
import { getCaseReport } from './casesApi';
import { useCaseDetails, useCaseList, useStatistics } from './hooks';

/**
 * Renders inside your existing dashboard's content area.
 * Sidebar, header, notification bell and footer stay yours.
 *
 * Props:
 *  onNavigateDashboard – called by the breadcrumb, e.g. () => navigate('/investigator/dashboard')
 */
export default function InvestigationCasesPage({ onNavigateDashboard }) {
  const stats = useStatistics();
  const list = useCaseList();
  const details = useCaseDetails(list.upsert);
  const [modal, setModal] = useState(null); // 'create' | 'status' | 'details'
  const [report, setReport] = useState(null); // { caseId, blob }
  const [reportBusy, setReportBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((text, isError = false) => setToast({ text, isError }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const view = (caseId, row) => {
    details.select(caseId, row);
    document.getElementById('ic-case-details')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const search = async (filters) => {
    const found = await list.search(filters);
    if (found) details.select(found.caseId, found);
  };

  const refresh = () => { list.reload(); stats.reload(); };

  const created = ({ caseId, status }) => {
    setModal(null);
    notify(`Case ${caseId} created.`);
    list.upsert({ caseId, status });
    details.select(caseId, { caseId, status });
    refresh();
  };

  const statusUpdated = ({ caseId, status }) => {
    setModal(null);
    notify(`Case ${caseId} is now ${status}.`);
    list.upsert({ caseId, status });
    details.select(caseId, { ...details.data, status }); // reload history
    refresh();
  };

  const generateReport = async () => {
    const { caseId } = details;
    setReportBusy(true);
    try {
      setReport({ caseId, blob: await getCaseReport(caseId) });
    } catch (err) {
      notify(`Report for ${caseId}: ${err.message}`, true);
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <div className="ic-root">
      <nav className="ic-crumbs" aria-label="Breadcrumb">
        <button type="button" className="ic-link" onClick={onNavigateDashboard}>
          <Icon name="home" /> <span>Dashboard</span>
        </button>
        <span aria-hidden="true">›</span>
        <strong aria-current="page">Investigation Cases</strong>
      </nav>

      <Banner onCreate={() => setModal('create')} />
      <StatCards loading={stats.loading} data={stats.data} error={stats.error} onRetry={stats.reload} />
      <Filters onSearch={search} busy={list.loading} />
      <CasesTable rows={list.rows} loading={list.loading} error={list.error} page={list.page}
        totalPages={list.totalPages} onPage={list.setPage} onView={view}
        selectedId={details.caseId} onRetry={list.reload} />
      <CaseDetailsPanel caseId={details.caseId} data={details.data} loading={details.loading}
        error={details.error} reportBusy={reportBusy}
        onRetry={() => details.select(details.caseId)}
        onDetails={() => setModal('details')} onStatus={() => setModal('status')}
        onReport={generateReport} />

      {modal === 'create' && <CreateCaseModal onClose={() => setModal(null)} onCreated={created} />}
      {modal === 'status' && details.data && (
        <StatusModal caseId={details.caseId} current={details.data.status}
          onClose={() => setModal(null)} onUpdated={statusUpdated} />
      )}
      {modal === 'details' && details.data && <DetailsModal data={details.data} onClose={() => setModal(null)} />}
      {report && <ReportModal caseId={report.caseId} blob={report.blob} onClose={() => setReport(null)} />}

      {toast && (
        <div className={`ic-toast${toast.isError ? ' is-error' : ''}`} role={toast.isError ? 'alert' : 'status'}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
