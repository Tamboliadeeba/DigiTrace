import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCircle2, Search, ShieldAlert, Sparkles, TriangleAlert } from 'lucide-react';
import { Banner, Card, Details, Modal, Msg, Select, Stats, Table } from '../../../components/ui.jsx';
import { useLoad } from '../../../hooks.js';
import { dateTime, label } from '../../../format.js';

const STATUSES = ['NEW', 'ACKNOWLEDGED', 'UNDER_INVESTIGATION', 'RESOLVED', 'DISMISSED'];
const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const CATEGORIES = [
  ['HIGH_RISK_ACCOUNT', 'High-risk account'], ['SUSPICIOUS_TRANSACTION', 'Suspicious transaction'],
  ['SUSPICIOUS_NETWORK', 'Suspicious network'], ['ANALYSIS_COMPLETED', 'Analysis completed'],
  ['ANALYSIS_FAILED', 'Analysis failed'], ['ANALYSIS_ISSUE', 'Analysis data issue'],
];
const NEXT = {
  NEW: ['ACKNOWLEDGED', 'UNDER_INVESTIGATION', 'RESOLVED', 'DISMISSED'],
  ACKNOWLEDGED: ['UNDER_INVESTIGATION', 'RESOLVED', 'DISMISSED'],
  UNDER_INVESTIGATION: ['RESOLVED', 'DISMISSED'],
};
const TONE = {
  CRITICAL: 'critical', HIGH: 'gold', MEDIUM: 'blue', LOW: 'pale', INFO: 'muted',
  NEW: 'gold', ACKNOWLEDGED: 'pale', UNDER_INVESTIGATION: 'blue', RESOLVED: 'pale', DISMISSED: 'muted',
};
const EMPTY = { search: '', status: '', severity: '', category: '' };

const Tag = ({ value }) => <span className={`badge ${TONE[value] || 'blue'}`}>{label(value)}</span>;
const typeName = (a) => CATEGORIES.find(([v]) => v === a.category)?.[1] || label(a.alertType);
const caseLink = (id) => id && <Link to={`/investigator/cases/${id}`}>{id}</Link>;

export default function AlertsPage({ api }) {
  const [filter, setFilter] = useState(EMPTY);
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);

  // Wait for a pause in typing before searching.
  useEffect(() => {
    const t = setTimeout(() => { setFilter((f) => ({ ...f, search: text.trim() })); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [text]);

  const list = useLoad(() => api.list(Object.fromEntries(Object.entries({ ...filter, page }).filter(([, v]) => v))), [filter, page]);
  const stats = useLoad(() => api.stats());
  const count = (group, ...keys) => stats.data && keys.reduce((n, k) => n + (stats.data[group]?.[k] || 0), 0);
  const refresh = () => { list.reload(); stats.reload(); };
  const choose = (key) => (value) => { setFilter({ ...filter, [key]: value }); setPage(1); };
  const clear = () => { setText(''); setFilter(EMPTY); setPage(1); };
  const filtered = text || Object.values(filter).some(Boolean);
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.limit)) : 1;

  const rows = (list.data?.alerts || []).map((a) => [
    a.id, `#${a.id}`, typeName(a), a.accountId || '—', caseLink(a.caseId) || '—',
    a.riskScore ?? '—', <Tag value={a.severity} />, <Tag value={a.status} />, dateTime(a.createdAt),
    <button className="btn small" onClick={() => setOpenId(a.id)}>View Details</button>,
  ]);

  return (
    <>
      <Banner icon={Bell} title="Investigation" accent="Alerts" text="Alerts are signals for review, not proof of fraud.">
        <button className="btn" onClick={refresh}>Refresh</button>
      </Banner>
      <Msg error={stats.error && `Summary could not be loaded. ${stats.error}`} />
      <Stats items={[
        [Bell, count('byStatus', ...STATUSES), 'Total Alerts'],
        [Sparkles, count('byStatus', 'NEW'), 'New Alerts'],
        [Search, count('byStatus', 'UNDER_INVESTIGATION'), 'Under Investigation'],
        [CheckCircle2, count('byStatus', 'RESOLVED'), 'Resolved Alerts'],
        [TriangleAlert, count('bySeverity', 'CRITICAL', 'HIGH'), 'High Severity Alerts', true],
      ]} />
      <Card title="Alert list" icon={ShieldAlert}>
        <div className="filters">
          <input value={text} maxLength={100} onChange={(e) => setText(e.target.value)} aria-label="Search alerts" placeholder="Alert ID, account, case or description" />
          <Select value={filter.status} onChange={choose('status')} aria-label="Status" options={[['', 'All statuses'], ...STATUSES.map((s) => [s, label(s)])]} />
          <Select value={filter.severity} onChange={choose('severity')} aria-label="Severity" options={[['', 'All severities'], ...SEVERITIES.map((s) => [s, label(s)])]} />
          <Select value={filter.category} onChange={choose('category')} aria-label="Alert type" options={[['', 'All alert types'], ...CATEGORIES]} />
          <button className="btn small" disabled={!filtered} onClick={clear}>Clear Filters</button>
        </div>
        {list.error && <><Msg error={list.error} /><button className="btn small" onClick={list.reload}>Retry</button></>}
        {list.loading && <p className="loading">Loading alerts…</p>}
        {!list.loading && !list.error && (
          <Table
            head={['Alert ID', 'Alert Type', 'Account', 'Case ID', 'Risk Score', 'Severity', 'Status', 'Date and Time', 'Details']}
            rows={rows}
            empty={filtered ? 'No alerts match these filters.' : 'No alerts yet. They appear after a dataset is analysed.'}
          />
        )}
        {pages > 1 && (
          <div className="filters">
            <button className="btn small" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page} of {pages}</span>
            <button className="btn small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </Card>
      {openId != null && <AlertDetails api={api} id={openId} onClose={() => setOpenId(null)} onChange={refresh} />}
    </>
  );
}

function AlertDetails({ api, id, onClose, onChange }) {
  const { data: a, error, loading, reload } = useLoad(() => api.get(id), [id]);
  const [remarks, setRemarks] = useState('');
  const [next, setNext] = useState('');
  const [saved, setSaved] = useState('');
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setSaved('');
    if (!next) return setFailed('Choose a new status.');
    if (!remarks.trim()) return setFailed('Enter a remark explaining this update.');
    setBusy(true);
    setFailed('');
    try {
      await api.setStatus(id, next, remarks.trim());
      setSaved(`Status updated to ${label(next)}.`);
      setRemarks('');
      setNext('');
      reload();
      onChange();
    } catch (e) { setFailed(e.message); }
    setBusy(false);
  };

  return (
    <Modal title={`Alert #${id}`} onClose={onClose}>
      <Msg error={error} />
      {error && <button className="btn small" onClick={reload}>Retry</button>}
      {loading && !a && <p className="loading">Loading alert…</p>}
      {a && (
        <>
          <Details items={[
            ['Alert type', typeName(a)], ['Severity', <Tag value={a.severity} />], ['Status', <Tag value={a.status} />],
            ['Related account', a.accountId], ['Related case', caseLink(a.caseId)], ['Risk score', a.riskScore],
            ['Dataset', a.datasetId], ['Generated', dateTime(a.createdAt)],
          ]} />
          <h4>Description</h4>
          <p>{a.description}</p>
          <h4>Fraud rules triggered</h4>
          {a.rules?.length
            ? <ul>{a.rules.map((r) => <li key={r.ruleId}><Tag value={r.severity} /> {r.ruleId} {r.name}: {r.explanation}</li>)}</ul>
            : <p>No fraud rules are recorded for this alert.</p>}
          {NEXT[a.status] ? (
            <>
              <h4>Update status</h4>
              <div className="filters">
                <Select value={next} onChange={setNext} aria-label="New status" options={[['', 'Choose new status'], ...NEXT[a.status].map((v) => [v, label(v)])]} />
              </div>
              <textarea rows={3} style={{ width: '100%' }} value={remarks} maxLength={1000} onChange={(e) => setRemarks(e.target.value)} aria-label="Remark" placeholder="Remark (required)" />
              <button className="btn primary" disabled={busy || loading} onClick={submit}>{busy ? 'Updating…' : 'Update status'}</button>
            </>
          ) : <p>This alert is closed. Its status can no longer be changed.</p>}
          <Msg error={failed} ok={saved} />
          <h4>History (newest first)</h4>
          {a.history?.length
            ? <ol className="timeline">{a.history.map((h) => (
              <li key={h.id}>
                <strong>{h.previousValue ? `${label(h.previousValue)} to ${label(h.newValue)}` : 'Alert created'}</strong>
                <div>{h.investigatorName || h.investigatorId || 'System'}{h.investigatorName && ` (${h.investigatorId})`}, {dateTime(h.at)}</div>
                {h.remarks && <div>Remark: {h.remarks}</div>}
                <small>History #{h.id}, alert #{h.alertId}</small>
              </li>
            ))}</ol>
            : <p>No history recorded.</p>}
        </>
      )}
    </Modal>
  );
}
