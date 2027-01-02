import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CircleCheck, FilePlus2, FileText, FolderOpen, ShieldAlert } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Badge, Card, Details, Field, Modal, Msg, Score, Select, Stats, Table } from '../../components/ui.jsx';
import { date, label, money, save } from '../../format.js';
import { CreateCaseForm } from './Cases.jsx';
import './Dashboard.css';

const STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'].map((s) => [s, label(s)]);
const WAITING = ['SUBMITTED', 'UNDER_REVIEW'];

export function Dashboard() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [filter, setFilter] = useState('WAITING');
  const complaints = useLoad(() => api.reviewQueue().then((d) => d.complaints));
  const cases = useLoad(() => api.cases().then((d) => d.cases));
  const [openId, setOpenId] = useState(params.get('complaint') || '');
  // A notification can link straight to a complaint, also while this page is already open.
  useEffect(() => { setOpenId(params.get('complaint') || ''); }, [params]);
  const q = (params.get('q') || '').toLowerCase();
  const shown = (complaints.data || []).filter((c) => (filter === 'ALL' || (filter === 'WAITING' ? WAITING.includes(c.status) : c.status === filter))
    && (!q || `${c.complaintId} ${c.userName}`.toLowerCase().includes(q)));
  const running = (cases.data || []).filter((c) => c.status === 'OPEN');
  // A dash is shown until the data has loaded, so a failed request never reads as zero.
  const count = (list, test) => (list ? list.filter(test).length : null);
  const summary = [
    [FilePlus2, count(complaints.data, (c) => c.status === 'SUBMITTED'), 'New Complaints', 'cyan'],
    [FolderOpen, count(cases.data, (c) => c.status === 'OPEN'), 'Active Cases', 'blue'],
    // Same threshold as the HIGH risk level: open cases scoring 70 or more.
    [ShieldAlert, count(cases.data, (c) => c.status === 'OPEN' && c.riskScore >= 70), 'High-Risk Cases', true],
    [CircleCheck, count(cases.data, (c) => c.status === 'CLOSED'), 'Resolved Cases', 'green'],
  ];
  const openCase = (id) => navigate(`/investigator/cases/${id}`);

  return (
    <div className="inv-dash">
      <section className="inv-hero">
        <div>
          <h2>Investigator Dashboard</h2>
          <p>Monitor suspicious financial activities, review complaints and manage ongoing investigations.</p>
        </div>
        <HeroArt />
      </section>
      <Stats items={summary} />
      <Card title="New Complaints" icon={FileText} action={<Select aria-label="Complaint status" value={filter} onChange={setFilter} options={[['WAITING', 'New and under review'], ...STATUSES, ['ALL', 'All complaints']]} />}>
        <Msg error={complaints.error} />
        <Table head={['Complaint ID', 'User', 'Amount', 'Status', 'Action']}
          empty={complaints.loading ? 'Loading…' : complaints.error ? 'Complaints could not be loaded.' : 'No complaints to show.'}
          rows={shown.map((c) => [c.complaintId, c.complaintId, c.userName, money(c.amount), <Badge value={c.status} />,
            <button className="btn small" onClick={() => setOpenId(c.complaintId)}>Open</button>])} />
      </Card>
      <Card title="Running Cases" icon={FolderOpen}>
        <Msg error={cases.error} />
        <Table head={['Case ID', 'Suspect Account', 'Risk Score', 'Status', 'Created', 'Action']} onRow={openCase}
          empty={cases.loading ? 'Loading…' : cases.error ? 'Cases could not be loaded.' : 'No running cases.'}
          rows={running.map((c) => [c.caseId, c.caseId, c.accountReference || '—', <Score value={c.riskScore} />, <Badge value={c.status} />, date(c.createdAt),
            <button className="btn small">View Case</button>])} />
      </Card>
      {openId && <Complaint id={openId} onClose={() => { setOpenId(''); cases.reload(); }} onSaved={complaints.reload} />}
    </div>
  );
}

// Decorative: money moving between accounts into a fingerprint shield.
function HeroArt() {
  const nodes = [[30, 34], [84, 112], [120, 40], [400, 28], [446, 96], [372, 122]];
  return (
    <svg className="inv-art" viewBox="0 0 480 150" aria-hidden="true" fill="none">
      <path className="links" d="M30 34L120 40L196 70M30 34L84 112L196 86M84 112L120 40M284 66L400 28L446 96L372 122L284 88M400 28L372 122" />
      {nodes.map(([x, y]) => <g key={x}><circle className="halo" cx={x} cy={y} r="10" /><circle className="dot" cx={x} cy={y} r="3.5" /></g>)}
      <ellipse className="orbit" cx="240" cy="80" rx="106" ry="30" transform="rotate(-12 240 80)" />
      <path className="shield" d="M240 8l52 18v44c0 34-22 58-52 72-30-14-52-38-52-72V26z" />
      <g className="print">
        <path d="M220 98c-7-10-8-20-8-30a28 28 0 0 1 56 0v8" />
        <path d="M230 108c-7-12-8-24-8-40a18 18 0 0 1 36 0c0 14 1 24 7 32" />
        <path d="M244 112c-9-14-12-27-12-44a8 8 0 0 1 16 0c0 18 3 29 10 38" />
        <path d="M240 68c0 20 2 30 6 38" />
      </g>
      <circle className="seal" cx="288" cy="34" r="5" />
    </svg>
  );
}

function Complaint({ id, onClose, onSaved }) {
  const { data: item, error, loading, reload } = useLoad(() => api.complaint(id), [id]);
  const [next, setNext] = useState('');
  const [remark, setRemark] = useState('');
  const [msg, setMsg] = useState({});
  const [making, setMaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const status = next || item?.status || '';

  async function update() {
    setBusy(true); setMsg({});
    try {
      if (status === item.status && !remark.trim()) throw new Error('Choose a new status or enter a remark.');
      await api.reviewComplaint(id, { status, remark: remark.trim() });
      setMsg({ ok: 'Saved. The user has been notified.' });
      setRemark(''); setNext('');
      reload(); onSaved();
    } catch (e) { setMsg({ error: e.message }); }
    setBusy(false);
  }
  // The tab is opened during the click, otherwise the browser blocks it as a pop-up.
  const view = (e) => {
    const tab = window.open('', '_blank');
    if (!tab) return setMsg({ error: 'Allow pop-ups to view files, or use Download.' });
    tab.opener = null;
    api.evidenceFile(id, e.evidenceId).then((blob) => {
      const url = URL.createObjectURL(blob);
      tab.location = url;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }, (err) => { tab.close(); setMsg({ error: err.message }); });
  };
  const download = (e) => api.evidenceFile(id, e.evidenceId).then((blob) => save(blob, e.fileName), (err) => setMsg({ error: err.message }));

  return (
    <Modal title={`Complaint ${id}`} onClose={onClose}>
      <Msg error={error} />
      {loading && !item && <p className="loading">Loading…</p>}
      {item && <>
        <Details items={[['Title', item.title], ['Description', item.description], ['Amount', money(item.amount)], ['Transaction ID', item.transactionId],
          ['Incident date', date(item.incidentDate)], ['Status', label(item.status)], ['Saved remark', item.remark]]} />
        <h4>Evidence</h4>
        {item.evidence?.length
          ? <div>{item.evidence.map((e) => <div key={e.evidenceId} className="filters"><span>{e.fileName}</span>
              <button className="btn small" aria-label={`View ${e.fileName}`} onClick={() => view(e)}>View</button>
              <button className="btn small" aria-label={`Download ${e.fileName}`} onClick={() => download(e)}>Download</button>
            </div>)}</div>
          : <p>No evidence uploaded.</p>}
        <div className="stack">
          {/* A reviewed complaint cannot go back to Submitted. */}
          <Field label="Status"><Select value={status} onChange={setNext} options={STATUSES.filter(([v]) => v !== 'SUBMITTED' || item.status === 'SUBMITTED')} /></Field>
          <Field label="Investigator remark"><textarea rows={2} maxLength={2000} value={remark} onChange={(e) => setRemark(e.target.value)} /></Field>
          <Msg {...msg} />
          <button className="btn primary" disabled={busy} onClick={update}>Save Update</button>
          <button className="btn" onClick={() => setMaking(!making)}>{making ? 'Cancel case creation' : 'Create Case From Complaint'}</button>
        </div>
        {making && <CreateCaseForm complaintId={id} />}
      </>}
    </Modal>
  );
}
