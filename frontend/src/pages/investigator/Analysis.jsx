import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowDownToLine, ArrowLeftRight, ArrowRight, ArrowUpFromLine, BarChart3, Brain, CheckCircle2, Fingerprint, Flag, Gauge, IndianRupee, Info, Landmark, Link as LinkIcon, RefreshCw, Search, Share2, Shield, ShieldCheck, Tag, Upload, Users, X, ZoomIn, ZoomOut } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Banner, Card, Details, Modal, Msg, Score, Select, Stats, Table } from '../../components/ui.jsx';
import { Bars, Donut, Lines } from '../../components/charts.jsx';
import { latestDataset, rememberDataset } from '../../dataset.js';
import { date, dateTime, money } from '../../format.js';
import NetworkMap, { KINDS, fit, kindOf, toLinks } from './NetworkMap.jsx';
import AccountResults from './AccountResults.jsx';

const sum = (list) => list.reduce((s, e) => s + e.amount, 0);
const group = (list, key) => list.reduce((m, x) => { (m[key(x)] ||= []).push(x); return m; }, {});

// Shared by the four analysis pages: choose or upload a dataset, then load its accounts and graph.
function useDataset(network = false) {
  const [params] = useSearchParams();
  const [id, setId] = useState(() => params.get('dataset') || latestDataset());
  const [input, setInput] = useState(id === 'latest' ? '' : id);
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  const state = useLoad(async () => {
    const info = await api.dataset(id);
    const real = info.datasetId || id;
    if (id === 'latest') setInput(real);
    // The network is built from the stored records, so it does not wait for risk scoring.
    if (info.status !== 'COMPLETED' && !network) return { info, accounts: [], nodes: [], edges: [] };
    const [{ accounts }, graph] = await Promise.all([
      info.status === 'COMPLETED' ? api.allAccounts(real) : { accounts: [] }, api.graph(real, network)]);
    return { info, accounts: [...accounts].sort((a, b) => b.riskScore - a.riskScore), ...graph };
  }, [id]);

  async function run(target) {
    setProblem(''); setBusy('Analysing…');
    try {
      await api.analyze(target);
      let status = 'PROCESSING';
      for (let i = 0; i < 90 && status === 'PROCESSING'; i += 1) {
        status = (await api.dataset(target)).status;
        if (status === 'PROCESSING') await new Promise((r) => setTimeout(r, 2000));
      }
      if (status === 'FAILED') throw new Error((await api.dataset(target)).errorMessage || 'Analysis failed.');
      if (status !== 'COMPLETED') throw new Error( 'Analysis is taking too long. Load the dataset again later.');
      rememberDataset(target); setId(target); setInput(target); state.reload();
    } catch (e) { setProblem(e.message); }
    setBusy('');
  }
  async function upload(file) {
    if (!file) return;
    setProblem(''); setBusy('Uploading…');
    try { const { datasetId } = await api.uploadDataset(file); await run(datasetId); }
    catch (e) { setProblem(e.message); setBusy(''); }
  }
  const data = state.data || { accounts: [], nodes: [], edges: [] };
  const bar = (
    <>
      <form className="filters" onSubmit={(e) => { e.preventDefault(); const v = input.trim(); if (v) { rememberDataset(v); setProblem(''); setId(v); state.reload(); } }}>
        <label>Dataset <input value={input} onChange={(e) => setInput(e.target.value)} /></label>
        <button className="btn">Load</button>
        <label className="btn primary"><Upload size={16} />Upload CSV<input type="file" accept=".csv" hidden onChange={(e) => { upload(e.target.files[0]); e.target.value = ''; }} /></label>
        <button type="button" className="btn" disabled={!!busy || !data.info} onClick={() => run(data.info?.datasetId)}>Run Analysis</button>
        <span className="hint">{busy || (state.loading ? 'Loading…' : data.info && `${data.info.status} · ${data.edges.length} transactions`)}</span>
      </form>
      <Msg error={problem || state.error} />
    </>
  );
  return { ...data, id: data.info?.datasetId || id, bar, busy, loading: state.loading };
}

const riskOf = (accounts) => Object.fromEntries(accounts.map((a) => [a.accountId, a]));
const levelData = (accounts) => ['HIGH', 'MEDIUM', 'LOW'].map((l) => ({ name: `${l[0]}${l.slice(1).toLowerCase()} Risk`, value: accounts.filter((a) => a.riskLevel === l).length }));

export function Transactions() {
  const d = useDataset();
  const navigate = useNavigate();
  const blank = { id: '', account: '', from: '', type: '', risk: '' };
  const [f, setF] = useState(blank);
  const [picked, setPicked] = useState('');
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const risk = riskOf(d.accounts);
  const top = (e) => [risk[e.source], risk[e.target]].filter(Boolean).sort((a, b) => b.riskScore - a.riskScore)[0];
  const rows = d.edges.filter((e) => e.id.toLowerCase().includes(f.id.toLowerCase())
    && `${e.source} ${e.target}`.toLowerCase().includes(f.account.toLowerCase())
    && (!f.from || e.timestamp.slice(0, 10) >= f.from) && (!f.type || e.type === f.type) && (!f.risk || top(e)?.riskLevel === f.risk));
  const flagged = rows.filter((e) => top(e)?.riskLevel === 'HIGH');
  const sel = rows.find((e) => e.id === picked) || flagged[0] || rows[0];
  const days = Object.entries(group(rows, (e) => e.timestamp.slice(0, 10))).sort()
    .map(([day, list]) => ({ day: date(day).slice(0, 6), all: list.length, flagged: list.filter((e) => top(e)?.riskLevel === 'HIGH').length, amount: sum(list) }));
  const types = [...new Set(d.edges.map((e) => e.type).filter(Boolean))];
  return (
    <>
      <Banner icon={BarChart3} title="Transaction" accent="Analysis" text="Analyse transaction patterns, identify unusual activity and examine suspicious money movements." />
      {d.bar}
      <AccountResults key={d.info?.datasetId} info={d.info} busy={d.busy} loading={d.loading} />
      <Stats items={[[ArrowLeftRight, rows.length, 'Total Transactions'], [Flag, flagged.length, 'Flagged Transactions'], [IndianRupee, money(sum(flagged)), 'Suspicious Amount'], [AlertTriangle, d.accounts.filter((a) => a.riskLevel === 'HIGH').length, 'High-Risk Accounts', true]]} />
      <div className="filters">
        <input aria-label="Transaction ID" placeholder="Transaction ID…" value={f.id} onChange={set('id')} />
        <input aria-label="Account" placeholder="Account Reference…" value={f.account} onChange={set('account')} />
        <label>From <input type="date" value={f.from} onChange={set('from')} /></label>
        <Select aria-label="Type" value={f.type} onChange={set('type')} options={[['', 'Transaction Type'], ...types]} />
        <Select aria-label="Risk" value={f.risk} onChange={set('risk')} options={[['', 'Risk Level'], ['HIGH', 'High'], ['MEDIUM', 'Medium'], ['LOW', 'Low']]} />
        <button className="btn" onClick={() => setF(blank)}>Reset</button>
      </div>
      <div className="grid two-one">
        <Card title="Transaction Activity Overview" icon={BarChart3}><Lines data={days} x="day" keys={[['all', 'All transactions'], ['flagged', 'Flagged']]} height={260} /></Card>
        <div>
          <Card title="Volume by Day (₹)"><Bars data={days} x="day" y="amount" height={110} /></Card>
          <Card title="Category Distribution"><Donut data={(types.length ? types : ['Unspecified']).map((t) => ({ name: t, value: rows.filter((e) => (e.type || 'Unspecified') === t).length }))} /></Card>
        </div>
        <Card title="Suspicious Transactions" icon={AlertTriangle}>
          <Table head={['Transaction ID', 'Sender', 'Receiver', 'Amount', 'Type', 'Date & Time', 'Risk', 'Action']} selected={sel?.id} onRow={setPicked}
            rows={[...rows].sort((a, b) => (top(b)?.riskScore || 0) - (top(a)?.riskScore || 0)).slice(0, 25).map((e) => [e.id, e.id, e.source, e.target, money(e.amount), e.type || '—', dateTime(e.timestamp), <Score value={top(e)?.riskScore} />, <button className="btn small">View</button>])} />
        </Card>
        <Card title="Transaction Details" icon={Info}>
          {sel ? <>
            <Details items={[['Reference', sel.id], ['Sender', sel.source], ['Receiver', sel.target], ['Amount', money(sel.amount)], ['Date', dateTime(sel.timestamp)], ['Method', sel.type], ['Risk Score', <Score value={top(sel)?.riskScore} />]]} />
            <button className="btn primary" onClick={() => navigate(`/investigator/cases?view=network&dataset=${d.id}&account=${sel.source}`)}>Trace Transaction →</button>
          </> : <p>No transaction selected.</p>}
        </Card>
      </div>
    </>
  );
}

function AccountModal({ datasetId, accountId, onClose }) {
  const { data, error } = useLoad(() => api.account(datasetId, accountId), [datasetId, accountId]);
  return (
    <Modal title={accountId} onClose={onClose}>
      <Msg error={error} />
      {data && <>
        <Details items={[['Risk Score', <Score value={data.riskScore} level={data.riskLevel} />], ['Money In', money(data.totalIn)], ['Money Out', money(data.totalOut)]]} />
        <h4>Why was this account flagged?</h4>
        <ul className="reasons">{data.reasons?.length ? data.reasons.map((r) => <li key={r}>{r}</li>) : <li>No suspicious indicators.</li>}</ul>
        <Link className="btn primary" to={`/investigator/cases?view=network&dataset=${datasetId}&account=${accountId}`}>View Network →</Link>
      </>}
    </Modal>
  );
}
const statsFor = (d, id) => {
  const own = d.edges.filter((e) => e.source === id || e.target === id);
  return { own, count: own.length, volume: sum(own), peers: new Set(own.map((e) => (e.source === id ? e.target : e.source))).size, last: own.map((e) => e.timestamp).sort().at(-1) };
};

const INDICATORS = [['Unusual Transaction Frequency', /frequen/i], ['Rapid Fund Movement', /rapid|within|soon/i], ['Unusual Account Activity', /unusual|abnormal|dormant/i], ['Multiple Account Connections', /multiple|accounts/i], ['Irregular Transaction Patterns', /pattern|split|layer|forward/i]];

export function Mules() {
  const d = useDataset();
  const navigate = useNavigate();
  const [picked, setPicked] = useState('');
  const [modal, setModal] = useState('');
  const mules = d.accounts.filter((a) => a.riskLevel !== 'LOW');
  const sel = mules.find((a) => a.accountId === picked) || mules[0];
  const detail = useLoad(() => (sel ? api.account(d.id, sel.accountId) : Promise.resolve(null)), [d.id, sel?.accountId]);
  const reasons = detail.data?.reasons || [];
  return (
    <>
      <Banner icon={Users} title="Mule Account" accent="Detection" text="Identify potentially suspicious accounts using behavioural analysis and transaction patterns." />
      {d.bar}
      <Stats items={[[Users, d.accounts.length, 'Accounts Analysed'], [AlertTriangle, mules.length, 'Potential Mule Accounts', true], [ShieldCheck, d.accounts.filter((a) => a.riskLevel === 'HIGH').length, 'High-Risk Accounts'], [Search, d.accounts.filter((a) => a.riskLevel === 'MEDIUM').length, 'Accounts To Review']]} />
      <Card title="AI-Powered Detection Engine" icon={Brain}>
        <div className="pipeline">{[[BarChart3, 'Account Activity Analysis'], [ArrowLeftRight, 'Transaction Pattern Analysis'], [Brain, 'Behavioural Feature Extraction'], [ShieldCheck, 'AI/ML Risk Classification']].map(([Icon, t], i) => <div key={t}>{i > 0 && <ArrowRight />}<span><Icon size={30} />{t}</span></div>)}</div>
      </Card>
      <div className="grid three-one">
        <Card title="Potential Mule Accounts" icon={Users}>
          <Table head={['Account', 'Transactions', 'Volume', 'Risk Score', 'Category', 'Last Activity', 'Action']} selected={sel?.accountId} onRow={setPicked}
            rows={mules.map((a) => { const s = statsFor(d, a.accountId); return [a.accountId, a.accountId, s.count, money(s.volume), <Score value={a.riskScore} level={a.riskLevel} />, `${a.riskLevel} RISK`, date(s.last), <button className="btn small" onClick={() => setModal(a.accountId)}>View Details →</button>]; })} />
        </Card>
        <Card title="Suspicious Behaviour Indicators">
          <ul className="indicators">{INDICATORS.map(([t, re]) => <li key={t} className={reasons.some((r) => re.test(r)) ? 'on' : ''}><CheckCircle2 size={18} />{t}</li>)}</ul>
          <p className="hint">Highlighted items match the selected account.</p>
        </Card>
      </div>
      {sel && (
        <Card title="Account Investigation Preview" action={<span className="buttons"><button className="btn primary" onClick={() => setModal(sel.accountId)}>Investigate Account →</button><button className="btn" onClick={() => navigate(`/investigator/cases?view=network&dataset=${d.id}&account=${sel.accountId}`)}>View Network →</button></span>}>
          <Details items={[['Account', sel.accountId], ['Risk Score', <Score value={sel.riskScore} level={sel.riskLevel} />], ['Connected Accounts', statsFor(d, sel.accountId).peers], ['Transactions', statsFor(d, sel.accountId).count], ['Explanation', reasons.join('. ') || '—']]} />
        </Card>
      )}
      {modal && <AccountModal datasetId={d.id} accountId={modal} onClose={() => setModal('')} />}
    </>
  );
}

const MAX_LINKS = 600; // more than this makes the browser layout unusably slow

export function Network() {
  const d = useDataset(true);
  const [params] = useSearchParams();
  const [picked, setPicked] = useState(params.get('account') || '');
  const [linkKey, setLinkKey] = useState('');
  const [open, setOpen] = useState(false); // the side drawer stays shut until an account or arrow is chosen
  const [find, setFind] = useState('');
  const [missing, setMissing] = useState('');
  const [risk, setRisk] = useState('');
  const [links, setLinks] = useState('all');
  const [labels, setLabels] = useState('key');
  const cy = useRef(null);
  const selected = d.nodes.some((n) => n.id === picked) ? picked : '';
  const link = linkKey ? toLinks(d.edges).find((l) => l.key === linkKey) : null;
  const detail = useLoad(() => (selected ? api.account(d.id, selected) : Promise.resolve(null)), [d.id, selected]);

  const focus = params.get('account');
  const drawn = useMemo(() => {
    const pairs = toLinks(d.edges);
    if (pairs.length <= MAX_LINKS) return { nodes: d.nodes, edges: d.edges, cut: 0 };
    const rank = (p) => (p.source === focus || p.target === focus ? Infinity : p.total);
    const kept = pairs.sort((a, b) => rank(b) - rank(a)).slice(0, MAX_LINKS);
    const ids = new Set(kept.flatMap((p) => [p.source, p.target]));
    return { nodes: d.nodes.filter((n) => ids.has(n.id)), edges: kept.flatMap((p) => p.list), cut: pairs.length - MAX_LINKS };
  }, [d.nodes, d.edges, focus]);

  const select = (id) => { setPicked(id); setLinkKey(''); setOpen(true); };
  const selectLink = (key) => { setLinkKey(key); setOpen(true); };
  const close = () => { setOpen(false); setPicked(''); setLinkKey(''); };
  const shown = open && Boolean(link || selected);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const zoom = (factor) => cy.current?.zoom({ level: cy.current.zoom() * factor, renderedPosition: { x: cy.current.width() / 2, y: cy.current.height() / 2 } });
  const reset = () => { setRisk(''); setLinks('all'); setLabels('key'); close(); setFind(''); setMissing(''); if (cy.current) fit(cy.current); };
  const search = (e) => {
    e.preventDefault();
    const q = find.trim().toLowerCase();
    if (!q) return;
    const hit = drawn.nodes.find((n) => n.id.toLowerCase() === q) || drawn.nodes.find((n) => n.id.toLowerCase().includes(q));
    setMissing(hit ? '' : `No account matches “${find.trim()}”.`);
    if (hit && cy.current) { select(hit.id); cy.current.center(cy.current.getElementById(hit.id)); }
  };
  const info = detail.data?.accountId === selected ? detail.data : null;
  const kind = info && KINDS[kindOf(info.riskLevel)];
  return (
    <div className="net">
      <section className="banner net-banner">
        <Share2 className="banner-icon" size={44} />
        <div><h2>Network <b>Visualization</b></h2><p>Explore connected financial accounts and visualise suspicious transaction relationships.</p></div>
        <svg className="net-art" viewBox="0 0 260 80" aria-hidden="true">
          <path d="M8 58 52 22 104 48 150 14 198 40 250 18M52 22 150 14M104 48 198 40 232 68M8 58 104 48" />
          {[[8, 58], [52, 22], [104, 48], [150, 14], [198, 40], [250, 18], [232, 68]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" />)}
        </svg>
        <span className="net-shield" aria-hidden="true"><Shield size={72} strokeWidth={1.2} /><Fingerprint size={32} /></span>
      </section>

      <form className="net-toolbar" onSubmit={search}>
        <button type="button" className="btn" title="Zoom in" aria-label="Zoom in" onClick={() => zoom(1.25)}><ZoomIn size={18} /></button>
        <button type="button" className="btn" title="Zoom out" aria-label="Zoom out" onClick={() => zoom(0.8)}><ZoomOut size={18} /></button>
        <button type="button" className="btn" title="Reset" aria-label="Reset" onClick={reset}><RefreshCw size={18} /></button>
        <label className="net-field net-search"><Search size={16} /><input aria-label="Search Account ID" placeholder="Search Account ID…" value={find} onChange={(e) => { setFind(e.target.value); setMissing(''); }} /></label>
        <label className="net-field"><ShieldCheck size={16} /><Select aria-label="Risk Level" value={risk} onChange={setRisk} options={[['', 'Risk Level'], ...Object.entries(KINDS).map(([k, v]) => [k, v.text])]} /></label>
        <label className="net-field"><LinkIcon size={16} /><Select aria-label="Transaction Links" value={links} onChange={(v) => { setLinks(v); setLinkKey(''); }} options={[['all', 'Transaction Links'], ['both', 'Selected account'], ['in', 'Incoming to selected'], ['out', 'Outgoing from selected'], ['high', 'High-risk links'], ['none', 'Hide links']]} /></label>
        <label className="net-field"><Tag size={16} /><Select aria-label="Show Labels" value={labels} onChange={setLabels} options={[['key', 'Show Labels'], ['all', 'All amounts'], ['ids', 'Account IDs only'], ['none', 'Hide labels']]} /></label>
        {missing && <span className="hint gold-text" role="status">{missing}</span>}
      </form>

      <div className={`net-body ${shown ? 'with-drawer' : ''}`}>
        <section className="card net-stage">
          <NetworkMap cy={cy} nodes={drawn.nodes} edges={drawn.edges} selected={selected} linkKey={link ? linkKey : ''} onSelect={select} onLink={selectLink} onClear={close} risk={risk} links={links} labels={labels} />
          {!d.nodes.length && <p className="net-empty">{d.busy || (d.loading ? 'Loading network…' : 'No accounts to show. Load or upload a dataset below.')}</p>}
          <ul className="legend">{Object.entries(KINDS).map(([k, v]) => <li key={k}><i style={{ background: v.color }} />{v.text}</li>)}</ul>
        </section>

        {shown && <aside className={`card net-panel ${link ? '' : 'red'}`} aria-live="polite">
          <header><h3>{link ? <ArrowLeftRight size={18} /> : <Users size={18} />}{link ? 'Selected Link' : 'Selected Account'}</h3>
            <button type="button" className="icon-btn" aria-label="Close panel" onClick={close}><X size={20} /></button></header>
          {link ? <>
            <Details items={[['From', link.source], ['To', link.target], ['Total Amount', money(link.total)], ['Transactions', link.list.length]]} />
            <ul className="net-tx">{link.list.map((e) => <li key={e.id}><b>{money(e.amount)}</b><span>{e.id}{e.type ? `, ${e.type}` : ''}</span><span>{dateTime(e.timestamp)}</span></li>)}</ul>
            {selected && <button type="button" className="btn small" onClick={() => setLinkKey('')}>Back to account</button>}
          </> : info ? <>
            <div className="net-id"><span><Landmark size={36} /></span><div><small>Account Reference</small><strong>{info.accountId}</strong></div></div>
            <dl className="net-rows">{[
              [Users, 'Account Holder', info.accountHolder || 'Not available'],
              [Landmark, 'Bank / Provider', info.bankName || 'Not available'],
              [Tag, 'Risk Score', <Score value={info.riskScore} level={info.riskLevel} />],
              [AlertTriangle, 'Risk Category', kind.text],
              [ArrowDownToLine, 'Total Incoming', money(info.totalIn)],
              [ArrowUpFromLine, 'Total Outgoing', money(info.totalOut)],
              [Share2, 'Connected Accounts', statsFor(d, info.accountId).peers],
              [Flag, 'Suspicious Activity', info.reasons?.length ? <span className="net-yes">Yes</span> : 'No'],
            ].map(([Icon, k, v]) => <div key={k}><dt><Icon size={17} />{k}</dt><dd>{v}</dd></div>)}</dl>
            {!!info.reasons?.length && <ul className="reasons">{info.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
          </> : <p>{detail.error ? '' : 'Loading…'}</p>}
          <Msg error={!link && detail.error} />
        </aside>}
      </div>
      {d.bar}
      {d.info?.status === 'FAILED' && <Msg error={`Risk scoring failed, so accounts are shown unscored. ${d.info.errorMessage || ''}`} />}
      <Msg error={d.network?.warning} />
      {drawn.cut > 0 && <p className="msg" role="status">Large dataset: showing the {MAX_LINKS} highest-value links. {drawn.cut} smaller links are not drawn.</p>}
      {d.network?.summary && <Card title="NetworkX Analysis" icon={Share2}>
        <Details items={[['Accounts', d.nodes.length], ['Transactions', d.edges.length], ['Observations', d.network.indicators.length]]} />
        <ul className="reasons">{d.network.indicators.slice(0, 20).map((i, n) => <li key={n}>{i.explanation}</li>)}</ul>
      </Card>}
    </div>
  );
}

export function Risk() {
  const d = useDataset();
  const [picked, setPicked] = useState('');
  const [modal, setModal] = useState('');
  const sel = d.accounts.find((a) => a.accountId === picked) || d.accounts[0];
  const detail = useLoad(() => (sel ? api.account(d.id, sel.accountId) : Promise.resolve(null)), [d.id, sel?.accountId]);
  const count = (l) => d.accounts.filter((a) => a.riskLevel === l).length;
  const s = sel && statsFor(d, sel.accountId);
  const share = (value, key) => Math.round((value / Math.max(1, ...d.accounts.map((a) => statsFor(d, a.accountId)[key]))) * 100);
  return (
    <>
      <Banner icon={Gauge} title="Risk" accent="Assessment" text="Evaluate suspicious accounts using risk scores and explainable indicators." />
      {d.bar}
      <Stats items={[[Users, d.accounts.length, 'Accounts Assessed'], [AlertTriangle, count('HIGH'), 'High Risk', true], [Info, count('MEDIUM'), 'Medium Risk'], [CheckCircle2, count('LOW'), 'Low Risk']]} />
      <div className="grid three">
        <Card title="Overall Account Risk Distribution"><Donut data={levelData(d.accounts)} /></Card>
        <Card title="Account Risk Score">
          {sel && <div className="gauge">
            <svg viewBox="0 0 200 115"><path d="M20 100a80 80 0 0 1 160 0" /><path className="value" d="M20 100a80 80 0 0 1 160 0" pathLength="100" strokeDasharray={`${sel.riskScore} 100`} /></svg>
            <strong>{sel.riskScore}<small>/100</small></strong>
            <p><b>{sel.riskLevel} RISK</b><br />{sel.accountId}</p>
          </div>}
        </Card>
        <Card title="Why Was This Account Flagged?">
          <ul className="reasons">{(detail.data?.reasons || []).map((r) => <li key={r}>{r}</li>)}{detail.data && !detail.data.reasons?.length && <li>No suspicious indicators.</li>}</ul>
          {sel && <button className="btn primary" onClick={() => setModal(sel.accountId)}>View Full Assessment →</button>}
        </Card>
      </div>
      <Card title="Activity Compared With The Highest Account">
        {s && [['Transaction Frequency', share(s.count, 'count')], ['Account Connectivity', share(s.peers, 'peers')], ['Transaction Volume', share(s.volume, 'volume')]].map(([t, v]) => <div key={t} className="meter"><span>{t}</span><progress max="100" value={v} /><b>{v}%</b></div>)}
      </Card>
      <Card title="Risk Assessment Records">
        <Table head={['Account', 'Risk Score', 'Risk Category', 'Transactions', 'Last Activity', 'Action']} selected={sel?.accountId} onRow={setPicked}
          rows={d.accounts.map((a) => { const x = statsFor(d, a.accountId); return [a.accountId, a.accountId, <Score value={a.riskScore} level={a.riskLevel} />, `${a.riskLevel} RISK`, x.count, dateTime(x.last), <button className="btn small" onClick={() => setModal(a.accountId)}>View Details →</button>]; })} />
      </Card>
      {modal && <AccountModal datasetId={d.id} accountId={modal} onClose={() => setModal('')} />}
    </>
  );
}
