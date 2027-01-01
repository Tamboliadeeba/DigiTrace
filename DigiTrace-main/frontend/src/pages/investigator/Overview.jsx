import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Eye, FileText, Folder, Inbox, PieChart, Plus, Search, Share2 } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { useNotes } from '../../components/Layout.jsx';
import { Badge, Banner, Card, Details, Field, Modal, Msg, Score, Select, Stats, Table } from '../../components/ui.jsx';
import { Bars, Donut, Lines } from '../../components/charts.jsx';
import { latestDataset } from '../../dataset.js';
import { ago, date, dateTime, money, save } from '../../format.js';

const levels = (accounts) => ['HIGH', 'MEDIUM', 'LOW'].map((l) => ({ name: `${l[0]}${l.slice(1).toLowerCase()} Risk`, value: accounts.filter((a) => a.riskLevel === l).length }));

export function Dashboard() {
  const summary = useLoad(api.dashboard);
  const cases = useLoad(() => api.cases().then((d) => d.cases));
  const accounts = useLoad(() => api.allAccounts(latestDataset()).then((d) => d.accounts));
  const { items } = useNotes();
  const list = cases.data || [];
  const byDay = Object.entries(list.reduce((m, c) => {
    const d = c.createdAt?.slice(0, 10);
    if (d) { m[d] ||= { total: 0, high: 0 }; m[d].total += 1; if (c.riskScore >= 70) m[d].high += 1; }
    return m;
  }, {})).sort().map(([d, v]) => ({ day: date(d).slice(0, 6), ...v }));
  const n = (f) => (cases.data ? list.filter(f).length : null);
  return (
    <>
      <Banner icon={PieChart} title="Investigation" accent="Overview" text="Monitor suspicious financial activity, analyse connected accounts and uncover money trails.">
        <span>{date(new Date())}</span>
      </Banner>
      <Msg error={summary.error} />
      <Stats items={[[Folder, cases.data && list.length, 'Total Cases'], [Search, summary.data?.openCases, 'Under Investigation'], [CheckCircle2, n((c) => c.status === 'CLOSED'), 'Resolved'], [AlertTriangle, n((c) => c.riskScore >= 70), 'High Risk Cases', true]]} />
      <p className="hint">{summary.data?.newComplaints ?? '—'} new complaints waiting · {summary.data?.highRiskAccounts ?? '—'} high-risk accounts · <Link to="/investigator/complaints">Review complaints →</Link></p>
      <div className="grid two-one">
        <Card title="Case Analytics"><Lines data={byDay} x="day" keys={[['total', 'Total cases'], ['high', 'High risk']]} /></Card>
        <Card title="Risk Distribution"><Donut data={levels(accounts.data || [])} /></Card>
        <Card title="Recent Activity" action={<Link to="/investigator/alerts">View All →</Link>}>
          <ul className="list">{items.slice(0, 4).map((x) => <li key={x.id} className="row"><i className="dot" /><span>{x.message}</span><small>{ago(x.createdAt)}</small></li>)}</ul>
        </Card>
        <Card title="Top Suspicious Accounts" icon={Share2} action={<Link to="/investigator/network">View Network →</Link>}>
          <Bars horizontal x="accountId" y="riskScore" data={[...(accounts.data || [])].sort((a, b) => b.riskScore - a.riskScore).slice(0, 4)} />
        </Card>
      </div>
    </>
  );
}

export function ComplaintReview() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState('');
  const list = useLoad(() => api.reviewQueue(status), [status]);
  const [item, setItem] = useState(null);
  const [next, setNext] = useState('');
  const [remark, setRemark] = useState('');
  const [msg, setMsg] = useState({});
  const q = (params.get('q') || '').toLowerCase();
  const rows = (list.data?.complaints || []).filter((c) => !q || `${c.complaintId} ${c.userName}`.toLowerCase().includes(q));
  const open = (id) => api.complaint(id).then((c) => { setItem(c); setNext(c.status); setRemark(''); setMsg({}); }, (e) => setMsg({ error: e.message }));
  async function update() {
    try {
      await api.reviewComplaint(item.complaintId, { status: next, remark: remark.trim() });
      setItem({ ...item, status: next });
      setMsg({ ok: 'Status updated. The user has been notified.' });
      list.reload();
    } catch (e) { setMsg({ error: e.message }); }
  }
  return (
    <>
      <Banner icon={Inbox} title="Complaint" accent="Review" text="Review user complaints, check evidence and update their status." />
      <div className="filters">
        <Select aria-label="Status" value={status} onChange={setStatus} options={[['', 'All Status'], ['SUBMITTED', 'Submitted'], ['UNDER_REVIEW', 'Under Review'], ['RESOLVED', 'Resolved'], ['REJECTED', 'Rejected']]} />
      </div>
      <Msg error={list.error || (!item && msg.error)} />
      <Card title="User Complaints" icon={FileText}>
        <Table head={['Complaint ID', 'User', 'Amount', 'Status', 'Action']} empty={list.loading ? 'Loading…' : 'No complaints.'}
          rows={rows.map((c) => [c.complaintId, c.complaintId, c.userName, money(c.amount), <Badge value={c.status} />, <button className="btn small" onClick={() => open(c.complaintId)}>Review →</button>])} />
      </Card>
      {item && (
        <Modal title={`Review ${item.complaintId}`} onClose={() => setItem(null)}>
          <Details items={[['Title', item.title], ['Description', item.description], ['Amount', money(item.amount)], ['Transaction ID', item.transactionId], ['Incident Date', date(item.incidentDate)], ['Evidence', item.evidence?.map((e) => e.fileName).join(', ') || 'None']]} />
          <div className="stack">
            <Field label="Status"><Select value={next} onChange={setNext} options={[['SUBMITTED', 'Submitted'], ['UNDER_REVIEW', 'Under Review'], ['RESOLVED', 'Resolved'], ['REJECTED', 'Rejected']]} /></Field>
            <Field label="Remark"><textarea rows="2" value={remark} onChange={(e) => setRemark(e.target.value)} /></Field>
            <Msg {...msg} />
            <button className="btn primary" onClick={update}>Update Status</button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function Cases() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const list = useLoad(() => api.cases().then((d) => d.cases));
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [risk, setRisk] = useState('');
  const [from, setFrom] = useState('');
  const [picked, setPicked] = useState('');
  const [detail, setDetail] = useState(null);
  const [creating, setCreating] = useState(false);
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const queue = useLoad(() => (creating ? api.reviewQueue() : Promise.resolve(null)), [creating]);
  const all = list.data || [];
  const term = (q || params.get('q') || '').toLowerCase();
  const level = (s) => (s >= 70 ? 'HIGH' : s >= 40 ? 'MEDIUM' : 'LOW');
  const rows = all.filter((c) => (!term || `${c.caseId} ${c.accountReference} ${c.complaintId}`.toLowerCase().includes(term))
    && (!status || c.status === status) && (!risk || level(c.riskScore) === risk) && (!from || c.createdAt?.slice(0, 10) >= from));
  const sel = rows.find((c) => c.caseId === picked) || rows[0];
  const n = (f) => (list.data ? all.filter(f).length : null);
  const open = (id) => api.caseById(id).then((c) => { setDetail(c); setRemark(''); setError(''); }, (e) => setError(e.message));

  async function create(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    try {
      const made = await api.createCase(body);
      setCreating(false); setError(''); setPicked(made.caseId); list.reload();
    } catch (err) { setError(err.message); }
  }
  async function toggle() {
    const next = detail.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    if (!remark.trim()) return setError('Add a remark before changing the status.');
    try { await api.updateCase(detail.caseId, { status: next, remark: remark.trim() }); await open(detail.caseId); list.reload(); }
    catch (err) { setError(err.message); }
  }
  const report = (id) => api.casePdf(id).then((b) => save(b, `${id}-report.pdf`), (e) => setError(e.message));

  return (
    <>
      <Banner icon={Folder} title="Investigation" accent="Cases" text="Manage, monitor and investigate suspicious financial activities.">
        <button className="btn primary" onClick={() => { setError(''); setCreating(true); }}><Plus size={16} />Create New Case</button>
      </Banner>
      <Stats items={[[FileText, list.data && all.length, 'Total Cases'], [Folder, n((c) => c.status === 'OPEN'), 'Active Cases'], [Search, n((c) => c.status === 'OPEN' && c.riskScore >= 70), 'High-Risk Open'], [CheckCircle2, n((c) => c.status === 'CLOSED'), 'Resolved Cases', true]]} />
      <div className="filters">
        <input aria-label="Search cases" placeholder="Search by Case ID or Account…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Case status" value={status} onChange={setStatus} options={[['', 'Case Status'], ['OPEN', 'Open'], ['CLOSED', 'Closed']]} />
        <Select aria-label="Risk level" value={risk} onChange={setRisk} options={[['', 'Risk Level'], ['HIGH', 'High'], ['MEDIUM', 'Medium'], ['LOW', 'Low']]} />
        <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      </div>
      <Msg error={list.error || (!detail && !creating && error)} />
      <Card title="All Investigation Cases" icon={FileText}>
        <Table head={['Case ID', 'Account', 'Fraud Category', 'Risk Score', 'Investigator', 'Created', 'Status', 'Action']} selected={sel?.caseId} onRow={setPicked}
          empty={list.loading ? 'Loading…' : 'No cases match.'}
          rows={rows.map((c) => [c.caseId, c.caseId, c.accountReference || '—', c.fraudCategory || '—', <Score value={c.riskScore} />, c.assignedInvestigator || '—', date(c.createdAt), <Badge value={c.status} />,
            <button className="btn small" onClick={() => open(c.caseId)}>View Case →</button>])} />
      </Card>
      {sel && (
        <Card title="Case Details" action={<span className="buttons"><button className="btn" onClick={() => open(sel.caseId)}><Eye size={16} />View Details</button><button className="btn primary" onClick={() => report(sel.caseId)}><FileText size={16} />Generate Report</button></span>}>
          <Details items={[['Case ID', sel.caseId], ['Account', sel.accountReference], ['Risk Score', <Score value={sel.riskScore} />], ['Transactions', sel.transactionCount], ['Status', <Badge value={sel.status} />], ['Investigator', sel.assignedInvestigator]]} />
        </Card>
      )}
      {creating && (
        <Modal title="Create New Case" onClose={() => setCreating(false)}>
          <form className="stack" onSubmit={create}>
            <Field label="Complaint"><select name="complaintId" required><option value="">Choose a complaint</option>{(queue.data?.complaints || []).map((c) => <option key={c.complaintId} value={c.complaintId}>{c.complaintId} – {c.userName}</option>)}</select></Field>
            <Field label="Dataset ID"><input name="datasetId" required defaultValue={latestDataset() === 'latest' ? '' : latestDataset()} placeholder="e.g. DS001" /></Field>
            <Field label="Suspect account (only if the transaction ID is not in the CSV)"><input name="accountReference" placeholder="Leave empty to find it automatically" /></Field>
            <Msg error={error || queue.error} />
            <button className="btn primary">Create Case</button>
          </form>
        </Modal>
      )}
      {detail && (
        <Modal title={detail.caseId} onClose={() => { setDetail(null); setError(''); }}>
          <Details items={[['Status', <Badge value={detail.status} />], ['Complaint', detail.complaintId], ['Dataset', detail.datasetId], ['Account', detail.accountReference]]} />
          <h4>History</h4>
          <ul className="list">{detail.history?.map((h, i) => <li key={i} className="row"><i className="dot" /><span>{h.action.replace(/_/g, ' ')} by {h.by}{h.remark && ` – ${h.remark}`}</span><small>{dateTime(h.at)}</small></li>)}</ul>
          <div className="stack">
            <Field label="Remark"><input value={remark} onChange={(e) => setRemark(e.target.value)} /></Field>
            <Msg error={error} />
            <span className="buttons">
              <button className="btn" onClick={toggle}>{detail.status === 'OPEN' ? 'Close Case' : 'Reopen Case'}</button>
              <button className="btn" onClick={() => report(detail.caseId)}>Download PDF</button>
              {detail.datasetId && <button className="btn primary" onClick={() => navigate(`/investigator/network?dataset=${detail.datasetId}&account=${detail.accountReference || ''}`)}>View Network</button>}
            </span>
          </div>
        </Modal>
      )}
    </>
  );
}
