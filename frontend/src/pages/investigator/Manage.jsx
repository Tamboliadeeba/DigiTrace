import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Clock, Download, Eye, FileText, Lock, Settings as Cog, ShieldCheck, User } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Badge, Banner, Card, Details, Field, Msg, Select, Stats, Table } from '../../components/ui.jsx';
import { PasswordButton } from '../../components/Password.jsx';
import { latestDataset } from '../../dataset.js';
import { csv, date, dateTime, save } from '../../format.js';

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
