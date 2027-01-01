import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileText, Folder, Plus, Search, Share2 } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Badge, Banner, Card, Details, Field, Modal, Msg, Score, Select, Stats, Table } from '../../components/ui.jsx';
import { latestDataset } from '../../dataset.js';
import { date, dateTime, label, money, save } from '../../format.js';
import { paymentItems } from '../../complaint.js';
import NetworkGraph from './NetworkGraph.jsx';

const levelOf = (s) => (s == null ? '' : s >= 70 ? 'HIGH' : s >= 40 ? 'MEDIUM' : 'LOW');
const Level = ({ score }) => (score == null ? <Badge value="NOT_SCORED" text="NOT SCORED" /> : <Badge value={levelOf(score)} text={levelOf(score)} />);
const CHANGE = { CASE_CLOSED: ['OPEN', 'CLOSED'], CASE_REOPENED: ['CLOSED', 'OPEN'] };

// Also used by the Dashboard, which passes the complaint being reviewed.
export function CreateCaseForm({ complaintId }) {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [manual, setManual] = useState(null); // accounts to choose from when the transaction is missing
  const queue = useLoad(() => (complaintId ? Promise.resolve(null) : api.reviewQueue()), [complaintId]);

  async function create(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    setError('');
    try { const made = await api.createCase(body); navigate(`/investigator/cases/${made.caseId}`); }
    catch (err) {
      setError(err.message);
      if (err.status === 422) {
        try { setManual((await api.results(body.datasetId.trim())).accounts); }
        catch (failed) { setError(`Analysed accounts could not be loaded. ${failed.message}`); }
      }
    }
  }

  return (
    <form className="stack" onSubmit={create} onChange={(e) => { if (e.target.name !== 'accountReference') setManual(null); }}>
      {complaintId ? <input type="hidden" name="complaintId" value={complaintId} />
        : <Field label="Complaint"><select name="complaintId" required><option value="">Choose a complaint</option>{(queue.data?.complaints || []).map((c) => <option key={c.complaintId} value={c.complaintId}>{c.complaintId} – {c.userName}</option>)}</select></Field>}
      <Field label="Dataset ID"><input name="datasetId" required defaultValue={latestDataset() === 'latest' ? '' : latestDataset()} placeholder="e.g. DS001" /></Field>
      {manual && <Field label="Suspect account (manual selection)"><select name="accountReference" required><option value="">Choose an account</option>{manual.map((a) => <option key={a.accountId} value={a.accountId}>{a.accountId}{a.riskScore != null && ` (score ${a.riskScore})`}</option>)}</select></Field>}
      <Msg error={error || queue.error} />
      <button className="btn primary">Create Case</button>
    </form>
  );
}

export function Cases() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const list = useLoad(() => api.cases().then((d) => d.cases));
  const blank = { q: params.get('q') || '', status: '', risk: '', from: '' };
  const [f, setF] = useState(blank);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const queue = useLoad(() => (creating ? api.reviewQueue() : Promise.resolve(null)), [creating]);
  const all = list.data || [];
  const term = f.q.trim().toLowerCase();
  const rows = all.filter((c) => (!term || `${c.caseId} ${c.accountReference || ''} ${c.complaintId}`.toLowerCase().includes(term))
    && (!f.status || c.status === f.status) && (!f.risk || levelOf(c.riskScore) === f.risk) && (!f.from || c.createdAt?.slice(0, 10) >= f.from));
  const n = (test) => (list.data ? all.filter(test).length : null);
  const open = (id) => navigate(`/investigator/cases/${id}`);

  async function create(e) {
    e.preventDefault();
    try { const made = await api.createCase(Object.fromEntries(new FormData(e.target))); open(made.caseId); }
    catch (err) { setError(err.message); }
  }

  return (
    <>
      <Banner icon={Folder} title="Investigation" accent="Cases" text="Manage, monitor and investigate suspicious financial activities.">
        <button className="btn primary" onClick={() => { setError(''); setCreating(true); }}><Plus size={16} />Create New Case</button>
      </Banner>
      <Stats items={[[FileText, n(() => true), 'Total Cases'], [Folder, n((c) => c.status === 'OPEN'), 'Active Cases'], [Search, n((c) => c.status === 'OPEN' && c.riskScore >= 70), 'High-Risk Open'], [CheckCircle2, n((c) => c.status === 'CLOSED'), 'Resolved Cases', true]]} />
      <div className="filters">
        <input aria-label="Search cases" placeholder="Search by Case ID or Account…" value={f.q} onChange={set('q')} />
        <Select aria-label="Case status" value={f.status} onChange={set('status')} options={[['', 'Case Status'], ['OPEN', 'Open'], ['CLOSED', 'Closed']]} />
        <Select aria-label="Risk level" value={f.risk} onChange={set('risk')} options={[['', 'Risk Level'], ['HIGH', 'High'], ['MEDIUM', 'Medium'], ['LOW', 'Low']]} />
        <label>From <input type="date" value={f.from} onChange={set('from')} /></label>
        <button className="btn" onClick={() => setF({ q: '', status: '', risk: '', from: '' })}>Clear filters</button>
      </div>
      <Msg error={list.error} />
      <Card title="All Investigation Cases" icon={FileText}>
        <Table head={['Case ID', 'Suspect Account', 'Fraud Category', 'Risk Score', 'Risk Level', 'Case Status', 'Created Date', 'Action']} onRow={open}
          empty={list.loading ? 'Loading…' : all.length ? 'No cases match these filters.' : 'No cases yet.'}
          rows={rows.map((c) => [c.caseId, c.caseId, c.accountReference || '—', c.fraudCategory || '—', <Score value={c.riskScore} />, <Level score={c.riskScore} />, <Badge value={c.status} />, date(c.createdAt),
            <button className="btn small">View Details</button>])} />
      </Card>
      {creating && (
        <Modal title="Create New Case" onClose={() => setCreating(false)}>
          <form className="stack" onSubmit={create}>
            <Field label="Complaint"><select name="complaintId" required><option value="">Choose a complaint</option>{(queue.data?.complaints || []).map((c) => <option key={c.complaintId} value={c.complaintId}>{c.complaintId} – {c.userName}</option>)}</select></Field>
            <Field label="Dataset ID"><input name="datasetId" required defaultValue={latestDataset() === 'latest' ? '' : latestDataset()} placeholder="e.g. DS001" /></Field>
            <Msg error={error || queue.error} />
            <button className="btn primary">Create Case</button>
          </form>
        </Modal>
      )}
    </>
  );
}

// Accounts within two transfers of the suspect, in either direction.
function nearby(edges, suspect) {
  const seen = new Set([suspect]);
  for (let hop = 0; hop < 2; hop += 1) {
    const now = new Set(seen);
    edges.forEach((e) => { if (now.has(e.source)) seen.add(e.target); if (now.has(e.target)) seen.add(e.source); });
  }
  return seen;
}

function MoneyTrail({ datasetId, suspect }) {
  const graph = useLoad(() => api.graph(datasetId), [datasetId]);
  const [picked, setPicked] = useState({ account: suspect });
  const [whole, setWhole] = useState(false);
  const account = useLoad(() => (picked.account ? api.account(datasetId, picked.account) : Promise.resolve(null)), [datasetId, picked.account]);
  if (graph.loading || graph.error) return <Card title="Money Trail" icon={Share2}>{graph.error ? <Msg error={graph.error} /> : <p className="empty">Loading…</p>}</Card>;
  const ids = nearby(graph.data.edges, suspect);
  const nodes = whole ? graph.data.nodes : graph.data.nodes.filter((n) => ids.has(n.id));
  const edges = whole ? graph.data.edges : graph.data.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
  const tx = edges.find((e) => e.id === picked.edge);
  const own = graph.data.edges.filter((e) => e.source === suspect || e.target === suspect);
  const total = (list) => money(list.reduce((s, e) => s + e.amount, 0));
  const inn = own.filter((e) => e.target === suspect);
  const out = own.filter((e) => e.source === suspect);
  const info = account.data?.accountId === picked.account ? account.data : null;
  return (
    <>
      <div className="grid three-one">
        <Card title="Money Trail" icon={Share2} action={<button className="btn small" onClick={() => setWhole(!whole)}>{whole ? 'Show near suspect' : 'Show all accounts'}</button>}>
          <p className="hint">The diamond is the suspect account. Arrows point the way money moved. Select an account or arrow for details.</p>
          <NetworkGraph nodes={nodes} edges={edges} suspect={suspect} selected={picked.account} labels="all"
            onSelect={(id) => setPicked({ account: id })} onEdge={(id) => setPicked({ edge: id })} />
        </Card>
        <Card title={picked.edge ? 'Selected Transaction' : 'Selected Account'}>
          {tx && <Details items={[['Reference', tx.id], ['From', tx.source], ['To', tx.target], ['Amount', money(tx.amount)], ['Date', dateTime(tx.timestamp)], ['Method', tx.type]]} />}
          {info && <Details items={[['Account', info.accountId], ['Risk Score', <Score value={info.riskScore} level={info.riskLevel} />], ['Money received', money(info.totalIn)], ['Money sent', money(info.totalOut)]]} />}
          <Msg error={picked.account && account.error} />
        </Card>
      </div>
      <Card title="Transfers In Time Order">
        <Table head={['Date & Time', 'From', 'To', 'Amount', 'Reference']} selected={picked.edge} onRow={(id) => setPicked({ edge: id })} empty="No transfers for this account."
          rows={edges.map((e) => [e.id, dateTime(e.timestamp), e.source, e.target, money(e.amount), e.id])} />
      </Card>
      <Card title="Transaction Summary" className="summary-card">
        <Details items={[['Transactions', own.length], ['Money received', total(inn)], ['Money sent', total(out)],
          ['Senders', new Set(inn.map((e) => e.source)).size], ['Receivers', new Set(out.map((e) => e.target)).size]]} />
      </Card>
    </>
  );
}

export function CaseDetails() {
  const { caseId } = useParams();
  const navigate = useNavigate();
  const load = useLoad(() => api.caseById(caseId), [caseId]);
  const c = load.data?.caseId === caseId ? load.data : null;
  const suspect = useLoad(() => (c?.datasetId && c.accountReference ? api.account(c.datasetId, c.accountReference) : Promise.resolve(null)), [c?.datasetId, c?.accountReference]);
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const back = <Link className="btn" to="/investigator/cases">Back to cases</Link>;
  if (!c) return <>{back}{load.error ? <Msg error={load.error} /> : <p className="empty">Loading…</p>}</>;
  const isOpen = c.status === 'OPEN';
  const account = suspect.data;
  const k = c.complaint;

  async function change(status) {
    if (!remark.trim()) return setError('Enter a remark first.');
    setBusy(true); setError('');
    try { await api.updateCase(c.caseId, { status, remark: remark.trim() }); setRemark(''); load.reload(); }
    catch (e) { setError(e.message); }
    setBusy(false);
  }

  return (
    <div className="case-page">
      <div className="filters">
        {back}
        <button className="btn primary" onClick={() => navigate(`/investigator/reports?caseId=${c.caseId}`)}><FileText size={16} />Go to Report</button>
        <button className="btn" onClick={() => api.casePdf(c.caseId).then((b) => save(b, `${c.caseId}-report.pdf`), (e) => setError(e.message))}>Download PDF</button>
      </div>
      <Card title={c.caseId} icon={Folder} action={<Badge value={c.status} />}>
        <Details items={[['Fraud Category', c.fraudCategory], ['Suspect Account', c.accountReference], ['Risk Score', <Score value={c.riskScore} />], ['Risk Level', <Level score={c.riskScore} />],
          ['Money received', money(account?.totalIn)], ['Money sent', money(account?.totalOut)], ['Dataset', c.datasetId], ['Investigator', c.assignedInvestigator], ['Created', dateTime(c.createdAt)]]} />
      </Card>
      <div className="grid case-info">
        <Card title="Why Was This Account Flagged?">
          <Msg error={suspect.error} />
          {!c.accountReference ? <p>No suspect account is linked to this case.</p>
            : account && (account.reasons?.length ? <ul className="reasons">{account.reasons.map((r) => <li key={r}>{r}</li>)}</ul> : <p>The analysis recorded no specific reasons for this account.</p>)}
        </Card>
        <Card title="Linked Complaint">
          {k ? <><Details items={[['Complaint', c.complaintId], ['Title', k.title], ['Category', k.category], ['Amount', money(k.amount)], ['Incident date', date(k.incidentDate)], ['Transaction ID', k.transactionId], ...paymentItems(k), ['Status', label(k.status)]]} /><p>{k.description}</p></>
            : <p>Complaint details are not available.</p>}
        </Card>
      </div>
      {c.datasetId && c.accountReference ? <MoneyTrail key={c.caseId} datasetId={c.datasetId} suspect={c.accountReference} />
        : <Card title="Money Trail"><p className="empty">No dataset or suspect account is linked, so there is no money trail.</p></Card>}
      <Card title="Remarks And History">
        <ul className="list">{c.history.map((h, i) => (
          <li key={i} className="row"><i className="dot" />
            <span><b>{label(h.action)}</b> by {h.by}{CHANGE[h.action] && ` (${CHANGE[h.action].map(label).join(' → ')})`}{h.remark && <><br />{h.remark}</>}</span>
            <small>{dateTime(h.at)}</small>
          </li>))}
        </ul>
        <div className="stack">
          <Field label="Remark (required)"><textarea maxLength={2000} rows={3} value={remark} onChange={(e) => setRemark(e.target.value)} /></Field>
          <Msg error={error} />
          <span className="buttons">
            <button className="btn primary" disabled={busy || !remark.trim()} onClick={() => change(isOpen ? 'CLOSED' : 'OPEN')}>{isOpen ? 'Close Case' : 'Reopen Case'}</button>
            <button className="btn" disabled={busy || !remark.trim()} onClick={() => change(c.status)}>Add Remark Only</button>
          </span>
        </div>
      </Card>
    </div>
  );
}
