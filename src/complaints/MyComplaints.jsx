import { useCallback, useEffect, useState } from 'react';
import Icon from '../icons.jsx';
import PortalLayout from './PortalLayout.jsx';
import { listComplaints, getStats, getDetail } from './service.js';
import { applyFilters } from './filters.js';
import { STATUS, money, day, Badge, Progress, Details } from './parts.jsx';

const EMPTY = { id: '', status: '', from: '', to: '' };

export default function MyComplaints() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);
  const [draft, setDraft] = useState(EMPTY);
  const [filters, setFilters] = useState(EMPTY);
  const params = new URLSearchParams(window.location.search);
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [toast, setToast] = useState('');
  const [selectedId, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [panel, setPanel] = useState(false);
  const load = useCallback(() => {
    setError(''); setRows(null);
    listComplaints().then(setRows, (e) => setError(e.message));
    getStats().then(setStats, () => setStats(null));
  }, []);

  useEffect(() => {
    load();
    if (params.get('complaint')) view(params.get('complaint'));
  }, [load]);

  const shown = applyFilters(rows ?? [], filters, query);
  const selected = rows?.find((r) => r.complaintId === selectedId) ?? shown[0];
  const count = (s) => rows?.filter((r) => r.status === s).length;

  async function view(id) {
    setSelected(id); setToast('');
    try { setDetail(await getDetail(id)); } catch (e) { setToast(e.message); }
  }
  function uploaded(id, file) {
    const add = (r) => (r.complaintId === id ? { ...r, evidence: [...(r.evidence ?? []), file] } : r);
    setDetail((d) => d && add(d));
    setRows((all) => all.map(add));
  }
  const set = (key) => (e) => setDraft({ ...draft, [key]: e.target.value });
  return (
    <>
    <PortalLayout active="complaints" title="My Complaints" query={query} setQuery={setQuery} onComplaint={view}>
      {({ go }) => <>
          <section className="box hero">
            <Icon name="report" />
            <div><h1>My <b>Complaints</b></h1><p>View, manage and track the status of all your submitted complaints.</p></div>
            <span className="crest"><Icon name="shield" /></span>
            <button className="btn solid" onClick={() => go('submit')}>+ Submit New Complaint</button>
          </section>
          {toast && <p className="box" role="status">{toast}</p>}
          <section className="stats">
            {[['report', 'Total Complaints', stats?.totalComplaints ?? rows?.length], ['clock', 'Under Review', count('UNDER_REVIEW')],
              ['check', 'Resolved', stats?.resolved ?? count('RESOLVED')], ['alert', 'Rejected', count('REJECTED')]].map(([icon, label, n]) => (
              <div className={`box ${icon}`} key={label}><Icon name={icon} /><p><strong>{n == null ? '—' : String(n).padStart(2, '0')}</strong>{label}</p></div>
            ))}
          </section>
          <form className="filters" onSubmit={(e) => { e.preventDefault(); setFilters(draft); setSelected(null); }}>
            <input aria-label="Complaint ID" placeholder="Search by Complaint ID..." value={draft.id} onChange={set('id')} />
            <select aria-label="Status" value={draft.status} onChange={set('status')}>
              <option value="">All Status</option>
              {Object.entries(STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <label>From<input type="date" value={draft.from} onChange={set('from')} /></label>
            <label>To<input type="date" value={draft.to} onChange={set('to')} /></label>
            <button className="btn solid" aria-label="Search"><Icon name="search" /></button>
          </form>
          <section className="box">
            <h2><Icon name="report" />All Submitted Complaints</h2>
            {error ? <p role="alert">{error} <button className="btn" onClick={load}>Try again</button></p>
              : !rows ? <div className="skeleton" aria-label="Loading complaints" />
              : shown.length === 0 ? <p>{rows.length ? 'No complaints match these filters.' : 'You have not submitted any complaints yet.'}</p>
              : <div className="scroll"><table>
                <thead><tr>{['Complaint ID', 'Complaint Title', 'Incident Date', 'Amount', 'Status', 'Action'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{shown.map((r) => (
                  <tr key={r.complaintId} className={r === selected ? 'selected' : ''} onClick={() => setSelected(r.complaintId)}>
                    <td>{r.complaintId}</td><td>{r.title}</td><td>{day(r.incidentDate)}</td><td>{money(r.amount)}</td>
                    <td><Badge status={r.status} /></td>
                    <td><button className="btn" onClick={() => view(r.complaintId)}>View Details →</button></td>
                  </tr>
                ))}</tbody>
              </table></div>}
          </section>
          {selected && <section className="box">
            <h2><Icon name="report" />Selected Complaint Overview</h2>
            <div className="overview">
              <dl>{[['Complaint ID', selected.complaintId], ['Complaint Title', selected.title], ['Transaction Amount', money(selected.amount)],
                ['Incident Date', day(selected.incidentDate)], ['Current Status', <Badge status={selected.status} />]]
                .map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              <Progress status={selected.status} />
              <button className="btn" onClick={() => view(selected.complaintId)}>View Full Details →</button>
            </div>
          </section>}
      </>}
    </PortalLayout>
      {detail && <Details key={detail.complaintId} item={detail} onClose={() => setDetail(null)} onUploaded={uploaded} />}
    </>
  );
}
