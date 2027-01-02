import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileText, Folder, Plus, Search, Share2, X } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Badge, Banner, Card, Details, Field, Modal, Msg, Score, Select, Stats, Table } from '../../components/ui.jsx';
import { latestDataset } from '../../dataset.js';
import { date, dateTime, label, money } from '../../format.js';
import { PdfButton } from '../../components/PdfButton.jsx';
import { paymentItems } from '../../complaint.js';
import NetworkGraph from './NetworkGraph.jsx';
import AccountInfo from './AccountInfo.jsx';

// The level is the one stored with the analysis result, sent by the backend.
const Level = ({ level }) => (level ? <Badge value={level} text={level} /> : <Badge value="NOT_SCORED" text="NOT SCORED" />);
// The day in the viewer's time zone (YYYY-MM-DD), the same day the table shows.
const localDay = (value) => new Date(value).toLocaleDateString('en-CA');
const CHANGE = { CASE_CLOSED: ['OPEN', 'CLOSED'], CASE_REOPENED: ['CLOSED', 'OPEN'] };

// Also used by the Dashboard, which passes the complaint being reviewed.
// Without onCreated, a new case opens straight away.
export function CreateCaseForm({ complaintId, onCreated }) {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(null); // accounts to choose from when the transaction is missing
  const queue = useLoad(() => (complaintId ? Promise.resolve(null) : api.reviewQueue()), [complaintId]);
  const complaints = queue.data?.complaints || [];
  const [picked, setPicked] = useState(complaintId || '');
  const [datasetId, setDatasetId] = useState(() => (latestDataset() === 'latest' ? '' : latestDataset()));
  const found = useLoad(() => (picked ? api.matchComplaint(picked).then((r) => ({ ...r, complaintId: picked })) : Promise.resolve(null)), [picked]);
  // Ignore the answer for a complaint that is no longer selected.
  const lookup = found.data?.complaintId === picked ? found.data : null;
  const match = lookup?.match;
  const searching = Boolean(picked) && !lookup && !found.error;
  const [transactionId, setTransactionId] = useState('');
  const dataset = datasetId.trim().toUpperCase();
  // Suggestions come only from the dataset entered above.
  const txList = useLoad(() => (/^DS\d{3,19}$/.test(dataset)
    ? api.caseTransactions(dataset, transactionId.trim()).then((r) => ({ ...r, term: transactionId }))
    : Promise.resolve(null)), [dataset, transactionId]);
  const suggestions = txList.data?.datasetId === dataset ? txList.data.transactions : [];
  useEffect(() => { setTransactionId(match?.transactionId || ''); }, [match?.transactionId, picked]);

  // Fill in the dataset that holds the complaint's transaction.
  useEffect(() => { if (match) { setDatasetId(match.datasetId); setManual(null); setError(''); } }, [match?.datasetId, lookup?.complaintId]);

  async function create(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    body.datasetId = body.datasetId.trim().toUpperCase();
    setError('');
    setBusy(true);
    try {
      const made = await api.createCase(body);
      if (onCreated) onCreated(made.caseId);
      else navigate(`/investigator/cases/${made.caseId}`);
    } catch (err) {
      setError(err.message);
      if (err.status === 422 && body.datasetId && !body.transactionId.trim()) {
        try { setManual((await api.results(body.datasetId)).accounts); }
        catch (failed) { setError(`Analysed accounts could not be loaded. ${failed.message}`); }
      }
    }
    setBusy(false);
  }

  return (
    <form className="stack" onSubmit={create} onChange={(e) => { if (e.target.name !== 'accountReference') setManual(null); }}>
      {complaintId ? <input type="hidden" name="complaintId" value={complaintId} />
        : <Field label="Complaint"><select name="complaintId" required value={picked} onChange={(e) => { setPicked(e.target.value); setError(''); }}><option value="">{queue.loading ? 'Loading complaints…' : complaints.length ? 'Choose a complaint' : 'No complaints available'}</option>{complaints.map((c) => <option key={c.complaintId} value={c.complaintId}>{c.complaintId} – {c.userName}</option>)}</select></Field>}
      <Field label="Dataset ID"><input name="datasetId" value={datasetId} onChange={(e) => { setDatasetId(e.target.value); setTransactionId(''); setManual(null); }} placeholder="Filled automatically, or e.g. DS001" /></Field>
      <Field label="Transaction ID"><input name="transactionId" list="case-transactions" autoComplete="off" value={transactionId} onChange={(e) => setTransactionId(e.target.value)} placeholder="Leave empty to use the complaint’s transaction" /></Field>
      <datalist id="case-transactions">{suggestions.map((t) => <option key={t.transactionId} value={t.transactionId}>{`${t.fromAccount} → ${t.toAccount}, ${money(t.amount)}`}</option>)}</datalist>
      {txList.error && <Msg error={txList.error} />}
      {searching && <p className="hint" role="status">Looking for the complaint’s transaction…</p>}
      {match && dataset === match.datasetId && transactionId.trim().toLowerCase() === match.transactionId.toLowerCase() && <>
        <Details items={[['Transaction', match.transactionId], ['Amount', money(match.amount)], ['From', match.fromAccount],
          ['Suspect account', match.suspectAccount], ['Risk score', <Score value={match.riskScore} level={match.riskLevel} />], ['Risk level', <Level level={match.riskLevel} />]]} />
        {!match.amountMatches && <p className="msg" role="status">The transaction amount differs from the complaint amount. Check before creating the case.</p>}
      </>}
      {lookup && !match && <p className="hint" role="status">{lookup.complaintTransactionId
        ? `Transaction ID ${lookup.complaintTransactionId} is not in any uploaded dataset. Upload the file that contains it, or press Create Case to choose the account manually.`
        : 'This complaint has no transaction ID. Enter a dataset ID and press Create Case to choose the account manually.'}</p>}
      {manual && <Field label="Suspect account (manual selection)"><select name="accountReference" required><option value="">Choose an account</option>{manual.map((a) => <option key={a.accountId} value={a.accountId}>{a.accountId}{a.riskScore != null && ` (score ${a.riskScore})`}</option>)}</select></Field>}
      <Msg error={error || queue.error || found.error} />
      <button className="btn primary" disabled={busy || searching}>{busy ? 'Creating…' : 'Create Case'}</button>
    </form>
  );
}

const NO_FILTERS = { q: '', status: '', risk: '', from: '', to: '' };

export function Cases() {
  const [params, setParams] = useSearchParams();
  const { key: visit } = useLocation();
  const navigate = useNavigate();
  const list = useLoad(() => api.cases());
  const [f, setF] = useState(() => ({ ...NO_FILTERS, q: params.get('q') || '' }));
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState('');

  // The top bar search changes the address while this page is already open.
  useEffect(() => { setF((x) => ({ ...x, q: params.get('q') || '' })); }, [visit]);

  const all = list.data?.cases || [];
  const stats = list.data?.stats;
  const term = f.q.trim().toLowerCase();
  const badRange = Boolean(f.from && f.to && f.from > f.to);
  const rows = all.filter((c) => (!term || `${c.caseId} ${c.accountReference || ''} ${c.complaintId}`.toLowerCase().includes(term))
    && (!f.status || c.status === f.status) && (!f.risk || c.riskLevel === f.risk)
    && (badRange || ((!f.from || localDay(c.createdAt) >= f.from) && (!f.to || localDay(c.createdAt) <= f.to))));
  const open = (id) => navigate(`/investigator/cases/${id}`);

  function clear() {
    setF(NO_FILTERS);
    if (params.has('q')) {
      const rest = new URLSearchParams(params);
      rest.delete('q');
      setParams(rest, { replace: true });
    }
  }

  function done(caseId) {
    setCreating(false);
    setCreated(caseId);
    clear(); // so the new case is not hidden by an old filter
    list.reload();
  }

  return (
    <>
      <Banner icon={Folder} title="Investigation" accent="Cases" text="Manage, monitor and investigate suspicious financial activities.">
        <button className="btn primary" onClick={() => { setCreated(''); setCreating(true); }}><Plus size={16} />Create New Case</button>
      </Banner>
      {created && <p className="msg ok" role="status">Case {created} was created. <Link to={`/investigator/cases/${created}`}>Open it</Link></p>}
      <Stats items={[[FileText, stats?.total, 'Total Cases', 'cyan'], [Folder, stats?.active, 'Active Cases', 'violet'],
        [Search, stats?.highRiskOpen, 'High-Risk Open', 'red'], [CheckCircle2, stats?.resolved, 'Resolved Cases', 'green']]} />
      <div className="filters">
        <input aria-label="Search cases" placeholder="Search by Case ID or Account…" value={f.q} onChange={set('q')} />
        <Select aria-label="Case status" value={f.status} onChange={set('status')} options={[['', 'Case Status'], ['OPEN', 'Open'], ['CLOSED', 'Closed']]} />
        <Select aria-label="Risk level" value={f.risk} onChange={set('risk')} options={[['', 'Risk Level'], ['HIGH', 'High'], ['MEDIUM', 'Medium'], ['LOW', 'Low']]} />
        <label>From <input type="date" value={f.from} max={f.to || undefined} onChange={set('from')} /></label>
        <label>To <input type="date" value={f.to} min={f.from || undefined} onChange={set('to')} /></label>
        <button className="btn" onClick={clear}>Clear filters</button>
      </div>
      <Msg error={badRange && 'The From date is after the To date, so dates are not being filtered.'} />
      {list.error && <div className="load-error"><Msg error={list.error} /><button className="btn small" onClick={list.reload}>Try again</button></div>}
      <Card title="All Investigation Cases" icon={FileText} action={list.data && <span className="hint">Showing {rows.length} of {all.length}</span>}>
        <Table head={['Case ID', 'Suspect Account', 'Fraud Category', 'Risk Score', 'Risk Level', 'Case Status', 'Created Date', 'Action']} onRow={open}
          empty={list.loading ? 'Loading…' : list.error ? 'Cases could not be loaded.' : all.length ? 'No cases match these filters.' : 'No cases yet.'}
          rows={rows.map((c) => [c.caseId, c.caseId, c.accountReference ? `${c.accountReference}${c.suspectSource === 'MANUAL' ? ' (manual)' : ''}` : '—', c.fraudCategory || '—', <Score value={c.riskScore} level={c.riskLevel} />, <Level level={c.riskLevel} />, <Badge value={c.status} />, date(c.createdAt),
            <button className="btn small" aria-label={`View details of ${c.caseId}`}>View Details</button>])} />
      </Card>
      {creating && (
        <Modal title="Create New Case" onClose={() => setCreating(false)}>
          <CreateCaseForm onCreated={done} />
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
  const [picked, setPicked] = useState({}); // nothing is selected, so the drawer starts closed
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
  const peers = new Set(graph.data.edges.filter((e) => e.source === picked.account || e.target === picked.account)
    .map((e) => (e.source === picked.account ? e.target : e.source))).size;
  return (
    <>
      <div className="trail-body">
        <Card className="trail-graph" title="Money Trail" icon={Share2} action={<button className="btn small" onClick={() => setWhole(!whole)}>{whole ? 'Show near suspect' : 'Show all accounts'}</button>}>
          <p className="hint">The diamond is the suspect account. Arrows point the way money moved. Select an account or arrow for details.</p>
          <NetworkGraph nodes={nodes} edges={edges} suspect={suspect} selected={picked.account} labels="all"
            onSelect={(id) => setPicked({ account: id })} onEdge={(id) => setPicked({ edge: id })} onClear={() => setPicked({})} />
        </Card>
        {(tx || picked.account) && <aside className={`card net-panel ${tx ? '' : 'red'}`} aria-live="polite">
          <header><h3>{tx ? 'Selected Transaction' : 'Selected Account'}</h3>
            <button type="button" className="icon-btn" aria-label="Close panel" onClick={() => setPicked({})}><X size={20} /></button></header>
          {tx ? <Details items={[['Reference', tx.id], ['From', tx.source], ['To', tx.target], ['Amount', money(tx.amount)], ['Date', dateTime(tx.timestamp)], ['Method', tx.type]]} />
            : info ? <AccountInfo info={info} peers={peers} /> : <p>{account.error ? '' : 'Loading…'}</p>}
          <Msg error={!tx && account.error} />
        </aside>}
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
        <PdfButton key={c.caseId} caseId={c.caseId} />
      </div>
      <Card title={c.caseId} icon={Folder} action={<Badge value={c.status} />}>
        <Details items={[['Fraud Category', c.fraudCategory], ['Case Status', label(c.status)], ['Suspect Account', c.accountReference], ['Selected by', { MANUAL: 'Investigator (manual)', COMPLAINT_TRANSACTION: 'Complaint transaction' }[c.suspectSource]],
          ['Risk Score', <Score value={c.riskScore} level={c.riskLevel} />], ['Risk Level', <Level level={c.riskLevel} />],
          ['Money received', money(account?.totalIn)], ['Money sent', money(account?.totalOut)], ['Dataset', c.datasetId], ['Transaction ID', c.transactionId], ['Investigator', c.assignedInvestigator], ['Created', dateTime(c.createdAt)]]} />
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
