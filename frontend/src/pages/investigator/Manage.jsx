import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Clock, Download, Eye, FileText, Lock, Settings as Cog, ShieldCheck, User } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Badge, Banner, Card, Details, Field, Msg, Select, Stats, Table } from '../../components/ui.jsx';
import { PasswordButton } from '../../components/Password.jsx';
import { latestDataset } from '../../dataset.js';
import { csv, date, dateTime, save } from '../../format.js';

const HISTORY = 'digitrace.reports';
const readHistory = () => { try { return JSON.parse(localStorage.getItem(HISTORY)) || []; } catch { return []; } };
const TYPES = ['Account Investigation Report', 'Transaction Analysis Report', 'Network Analysis Report', 'Mule Account Detection Report'];
const SECTIONS = ['Transaction Analysis', 'Risk Assessment', 'Network Visualization'];

export function Reports() {
  // A case page can link here with ?caseId=CASE001.
  const preset = new URLSearchParams(window.location.search).get('caseId') || '';
  const cases = useLoad(() => api.cases().then((d) => d.cases));
  const [history, setHistory] = useState(readHistory);
  const [form, setForm] = useState({ caseId: preset, account: '', type: TYPES[0], from: '', sections: SECTIONS });
  const [error, setError] = useState('');
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));
  const keep = (list) => { setHistory(list); localStorage.setItem(HISTORY, JSON.stringify(list)); };

  // Builds a CSV of the chosen sections from the live API.
  async function sections(report) {
    const c = await api.caseById(report.caseId);
    const ds = c.datasetId || latestDataset();
    const rows = [['DigiTrace', report.type], ['Case', c.caseId, c.status], ['Generated', report.at]];
    const wanted = (a, b) => !report.account || [a, b].includes(report.account);
    const graph = await api.graph(ds);
    if (report.sections.includes('Transaction Analysis')) rows.push([], ['Transaction', 'From', 'To', 'Amount', 'Time'], ...graph.edges.filter((e) => wanted(e.source, e.target) && (!report.from || e.timestamp >= report.from)).map((e) => [e.id, e.source, e.target, e.amount, e.timestamp]));
    if (report.sections.includes('Risk Assessment')) rows.push([], ['Account', 'Risk score', 'Level'], ...(await api.allAccounts(ds)).accounts.filter((a) => wanted(a.accountId)).map((a) => [a.accountId, a.riskScore, a.riskLevel]));
    if (report.sections.includes('Network Visualization')) rows.push([], ['Account', 'Sends to'], ...graph.nodes.filter((n) => wanted(n.id)).map((n) => [n.id, graph.edges.filter((e) => e.source === n.id).map((e) => e.target).join(' ')]));
    return rows;
  }
  async function generate(e) {
    e.preventDefault();
    setError('');
    if (!form.caseId) return setError('Choose a case.');
    const report = { ...form, id: `RPT-${Date.now().toString().slice(-6)}`, at: new Date().toISOString() };
    try {
      csv(`${report.id}-${report.caseId}.csv`, await sections(report));
      keep([report, ...history]);
    } catch (err) { setError(err.message); }
  }
  const pdf = (caseId, view) => {
    const tab = view && window.open('', '_blank');
    api.casePdf(caseId).then((b) => { if (tab) tab.location = URL.createObjectURL(b); else save(b, `${caseId}-report.pdf`); }, (e) => { tab?.close(); setError(e.message); });
  };
  const toggle = (s) => set('sections')(form.sections.includes(s) ? form.sections.filter((x) => x !== s) : [...form.sections, s]);

  return (
    <>
      <Banner icon={FileText} title="Investigation" accent="Reports" text="Review, generate and manage financial investigation reports." />
      <Stats items={[[FileText, history.length, 'Total Reports'], [CheckCircle2, history.length, 'Generated Reports'], [Clock, cases.data?.filter((c) => !history.some((h) => h.caseId === c.caseId)).length, 'Cases Without Report'], [Eye, history.filter((h) => h.seen).length, 'Reviewed Reports', true]]} />
      <Card title="Generate New Investigation Report" icon={FileText}>
        <form className="form" onSubmit={generate}>
          <Field label="Case ID"><Select value={form.caseId} onChange={set('caseId')} options={[['', 'Select Case ID'], ...(cases.data || []).map((c) => [c.caseId, c.caseId])]} /></Field>
          <Field label="Account Reference (optional)"><input value={form.account} onChange={set('account')} /></Field>
          <Field label="Report Type"><Select value={form.type} onChange={set('type')} options={TYPES} /></Field>
          <Field label="Transactions from"><input type="date" value={form.from} onChange={set('from')} /></Field>
          <div className="wide checks">{SECTIONS.map((s) => <label key={s} className="check"><input type="checkbox" checked={form.sections.includes(s)} onChange={() => toggle(s)} />{s}</label>)}</div>
          <div className="wide"><Msg error={error || cases.error} /><button className="btn primary">Generate Report →</button> <button type="button" className="btn" disabled={!form.caseId} onClick={() => pdf(form.caseId)}>Official Case PDF</button></div>
        </form>
      </Card>
      <div className="grid three-one">
        <Card title="Previously Generated Reports">
          <Table head={['Report ID', 'Report Name', 'Case ID', 'Generated', 'Status', 'Action']} empty="No reports generated on this device yet."
            rows={history.map((r) => [r.id, r.id, r.type, r.caseId, dateTime(r.at), <Badge value={r.seen ? 'RESOLVED' : 'OPEN'} text={r.seen ? 'Reviewed' : 'Completed'} />,
              <span className="buttons">
                <button className="icon-btn" aria-label="View case PDF" onClick={() => { keep(history.map((x) => (x.id === r.id ? { ...x, seen: true } : x))); pdf(r.caseId, true); }}><Eye size={16} /></button>
                <button className="icon-btn" aria-label="Download CSV" onClick={() => sections(r).then((rows) => csv(`${r.id}.csv`, rows), (e) => setError(e.message))}><Download size={16} /></button>
              </span>])} />
        </Card>
        <Card title="Recent Report Activity">
          <ul className="list">{history.slice(0, 5).map((r) => <li key={r.id} className="row"><i className="dot" /><span>{r.id} generated</span><small>{date(r.at)}</small></li>)}{!history.length && <li className="empty">No activity yet.</li>}</ul>
        </Card>
      </div>
    </>
  );
}

export function InvestigatorProfile() {
  const me = useLoad(api.profile);
  const cases = useLoad(() => api.cases().then((d) => d.cases));
  const metrics = useLoad(api.metrics);
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState({});
  const p = me.data || {};
  const mine = (cases.data || []).filter((c) => c.assignedInvestigator === p.investigatorId);
  const submit = (e) => { e.preventDefault(); api.saveProfile(form).then(() => { setForm(null); setMsg({ ok: 'Profile saved.' }); me.reload(); }, (err) => setMsg({ error: err.message })); };
  const pct = (v) => (v == null ? 'Not measured yet' : `${Math.round(v * 100)}%`);
  return (
    <>
      <Banner icon={User} title="Investigator" accent="Profile" text="View and manage your professional investigator account." />
      <Msg error={me.error} />
      <Card title="Profile Overview" icon={User} action={<button className="btn primary" onClick={() => setForm({ name: p.name, mobile: p.mobile, location: p.location })}>Edit Profile</button>}>
        <div className="person"><span className="avatar big"><User size={44} /></span><div><h3>{p.name}</h3><p>Investigator ID: {p.investigatorId}<br />Role: {p.designation}</p></div></div>
      </Card>
      {form && (
        <Card title="Edit Information">
          <form className="form" onSubmit={submit}>
            {[['name', 'Full Name'], ['mobile', 'Mobile Number'], ['location', 'Office Location']].map(([k, t]) => <Field key={k} label={t}><input value={form[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>)}
            <div className="wide buttons"><button className="btn primary">Save</button><button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button></div>
          </form>
        </Card>
      )}
      <Msg {...msg} />
      <div className="grid two">
        <Card title="Personal Information"><Details items={[['Full Name', p.name], ['Official Email', p.email], ['Mobile Number', p.mobile], ['Department', p.department], ['Designation', p.designation], ['Office Location', p.location], ['Joined', date(p.joinedAt)]]} /></Card>
        <Card title="Investigator Information" icon={ShieldCheck}><Details items={[['Investigator ID', p.investigatorId], ['Assigned Cases', mine.length], ['Completed Cases', mine.filter((c) => c.status === 'CLOSED').length], ['Active Investigations', mine.filter((c) => c.status === 'OPEN').length]]} /></Card>
        <Card title="Account Security" icon={Lock}><PasswordButton /></Card>
        <Card title="Detection Model"><Details items={[['Version', metrics.data?.version], ['Precision', metrics.data && pct(metrics.data.precision)], ['Recall', metrics.data && pct(metrics.data.recall)], ['Last trained', date(metrics.data?.lastTrainedAt)]]} /><Msg error={metrics.error} /></Card>
      </div>
    </>
  );
}

const PREFS = 'digitrace.preferences';
const DEFAULTS = { timezone: 'India Standard Time', dateFormat: 'DD MMM YYYY', language: 'English', highRisk: true, suspicious: true, assignments: true, updates: true, reports: true, system: true };
const readPrefs = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS)) }; } catch { return DEFAULTS; } };

export function Settings() {
  const me = useLoad(api.profile);
  const [prefs, setPrefs] = useState(readPrefs);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState({});
  useEffect(() => { if (me.data) setName(me.data.name); }, [me.data]);
  async function saveAll() {
    try { await api.saveProfile({ name }); localStorage.setItem(PREFS, JSON.stringify(prefs)); setMsg({ ok: 'Settings saved.' }); }
    catch (e) { setMsg({ error: e.message }); }
  }
  const choose = (k, text, options) => <Field label={text}><Select value={prefs[k]} onChange={(v) => setPrefs({ ...prefs, [k]: v })} options={options} /></Field>;
  return (
    <>
      <Banner icon={Cog} title="Settings" text="Manage your investigator account preferences and security." />
      <div className="grid two">
        <Card title="Account Preferences" icon={User}>
          <div className="stack">
            <Field label="Display Name"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Official Email"><input value={me.data?.email || ''} disabled /></Field>
            {choose('timezone', 'Time Zone', ['India Standard Time'])}
            {choose('dateFormat', 'Date Format', ['DD MMM YYYY'])}
            {choose('language', 'Language Preference', ['English'])}
          </div>
        </Card>
        <Card title="Security & Authentication" icon={ShieldCheck}>
          <p>Password</p><PasswordButton />
          <p className="hint">Two-factor login and session management need backend support, so they are not switched on.</p>
        </Card>
        <Card title="Notification Settings" icon={Bell}>
          {[['highRisk', 'High-Risk Account Alerts'], ['suspicious', 'Suspicious Transaction Alerts'], ['assignments', 'New Case Assignments'], ['updates', 'Investigation Updates'], ['reports', 'Report Generation Updates'], ['system', 'System Notifications']].map(([k, t]) => (
            <label key={k} className="toggle">{t}<input type="checkbox" role="switch" checked={prefs[k]} onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked })} /></label>
          ))}
          <p className="hint">Saved on this device. Your backend must apply them to filter alerts.</p>
        </Card>
        <Card title="Privacy & Access Control" icon={Lock}><Details items={[['Account', me.data && `${me.data.name} · ${me.data.investigatorId}`], ['Data privacy', 'Protected as per DigiTrace policy']]} /></Card>
      </div>
      <Msg {...msg} /><Msg error={me.error} />
      <div className="buttons end">
        <button className="btn primary" onClick={saveAll}>Save All Changes</button>
        <button className="btn" onClick={() => { setPrefs(DEFAULTS); localStorage.removeItem(PREFS); setMsg({ ok: 'Preferences reset.' }); }}>Reset Preferences</button>
      </div>
    </>
  );
}
