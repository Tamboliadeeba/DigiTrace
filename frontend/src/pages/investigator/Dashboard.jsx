import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Folder, PieChart } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Badge, Banner, Card, Details, Field, Modal, Msg, Score, Select, Table } from '../../components/ui.jsx';
import { date, label, money, save } from '../../format.js';
import { CreateCaseForm } from './Cases.jsx';

const STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'].map((s) => [s, label(s)]);
const WAITING = ['SUBMITTED', 'UNDER_REVIEW'];

export function Dashboard() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [filter, setFilter] = useState('WAITING');
  const complaints = useLoad(() => api.reviewQueue().then((d) => d.complaints));
  const cases = useLoad(() => api.cases().then((d) => d.cases));
  const [openId, setOpenId] = useState('');
  const q = (params.get('q') || '').toLowerCase();
  const shown = (complaints.data || []).filter((c) => (filter === 'ALL' || (filter === 'WAITING' ? WAITING.includes(c.status) : c.status === filter))
    && (!q || `${c.complaintId} ${c.userName}`.toLowerCase().includes(q)));
  const running = (cases.data || []).filter((c) => c.status === 'OPEN');
  const openCase = (id) => navigate(`/investigator/cases/${id}`);

  return (
    <>
      <Banner icon={PieChart} title="Investigator" accent="Dashboard" text="Review new complaints and continue your running cases." />
      <Card title="New Complaints" icon={FileText} action={<Select aria-label="Complaint status" value={filter} onChange={setFilter} options={[['WAITING', 'New and under review'], ...STATUSES, ['ALL', 'All complaints']]} />}>
        <Msg error={complaints.error} />
        <Table head={['Complaint ID', 'User', 'Amount', 'Status', 'Action']}
          empty={complaints.loading ? 'Loading…' : complaints.error ? 'Complaints could not be loaded.' : 'No complaints to show.'}
          rows={shown.map((c) => [c.complaintId, c.complaintId, c.userName, money(c.amount), <Badge value={c.status} />,
            <button className="btn small" onClick={() => setOpenId(c.complaintId)}>Open</button>])} />
      </Card>
      <Card title="Running Cases" icon={Folder}>
        <Msg error={cases.error} />
        <Table head={['Case ID', 'Suspect Account', 'Risk Score', 'Status', 'Created', 'Action']} onRow={openCase}
          empty={cases.loading ? 'Loading…' : cases.error ? 'Cases could not be loaded.' : 'No running cases.'}
          rows={running.map((c) => [c.caseId, c.caseId, c.accountReference || '—', <Score value={c.riskScore} />, <Badge value={c.status} />, date(c.createdAt),
            <button className="btn small">View Case</button>])} />
      </Card>
      {openId && <Complaint id={openId} onClose={() => setOpenId('')} onSaved={complaints.reload} />}
    </>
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
