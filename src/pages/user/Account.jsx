import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CloudUpload, FileSearch, FileText, HelpCircle, Headphones, Lock, Settings as Cog, ShieldCheck, User } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { useNotes } from '../../components/Layout.jsx';
import { Banner, Card, Details, Field, Msg, Select, Stats } from '../../components/ui.jsx';
import { PasswordButton } from '../../components/Password.jsx';
import { getSession } from '../../session.js';
import { date } from '../../format.js';

const FAQ = [
  ['How do I submit a financial fraud complaint?', 'Open Submit Complaint, fill in the transaction and fraud details, attach evidence and submit.'],
  ['How can I track my complaint status?', 'Open My Complaints. You also get a notification whenever the status changes.'],
  ['What documents can I upload as evidence?', 'PDF, PNG or JPG files, up to 5 MB each.'],
  ['Can I update a submitted complaint?', 'You can add more evidence. Contact support to correct other details.'],
  ['How long does an investigation take?', 'It depends on the case. Watch your notifications for updates.'],
  ['How will I receive updates?', 'On the Notifications page and the bell icon at the top.'],
  ['Is my personal information secure?', 'Only you and authorised investigators can see your complaints.'],
  ['What if I uploaded the wrong document?', 'Open Upload Evidence, choose the complaint and delete the file.'],
];
const TOPICS = [
  [FileText, 'Complaint Assistance', 'File a complaint and understand its status.', '/user/submit'],
  [CloudUpload, 'Evidence Upload', 'Supported formats and upload problems.', '/user/evidence'],
  [Lock, 'Account & Security', 'Password and account privacy.', '/user/profile'],
  [FileSearch, 'Investigation Updates', 'Track progress and read updates.', '/user/complaints'],
];

export function Help() {
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ subject: '', category: '', complaintId: '', message: '' });
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    setOk('');
    if (!form.subject.trim() || !form.message.trim()) return setError('Enter a subject and describe your issue.');
    try {
      const res = await api.support(form);
      setError(''); setOk(`Request ${res.ticketId} received.`);
      setForm({ subject: '', category: '', complaintId: '', message: '' });
    } catch (err) { setError(err.message); }
  }
  const found = FAQ.filter((f) => f.join(' ').toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Banner icon={Headphones} title="Help &" accent="Support" text="Find answers to common questions or contact our support team." />
      <Card title="How can we help you?"><input aria-label="Search help" placeholder="Search for help, FAQs or common issues…" value={q} onChange={(e) => setQ(e.target.value)} /></Card>
      <div className="grid four">
        {TOPICS.map(([Icon, title, text, to]) => <Card key={title} title={title} icon={Icon}><p>{text}</p><Link to={to}>Learn More →</Link></Card>)}
      </div>
      <div className="grid two">
        <Card title="Frequently Asked Questions" icon={HelpCircle}>
          {found.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
          {!found.length && <p>No answers match your search.</p>}
        </Card>
        <Card title="Raise a Support Request" icon={Headphones}>
          <p>Email support: <a href="mailto:support@digitrace.in">support@digitrace.in</a></p>
          <form className="form" onSubmit={submit}>
            <Field label="Subject"><input value={form.subject} onChange={set('subject')} /></Field>
            <Field label="Related Complaint ID (optional)"><input value={form.complaintId} onChange={set('complaintId')} placeholder="e.g. CMP001" /></Field>
            <Field label="Issue Category" wide><Select value={form.category} onChange={(v) => setForm({ ...form, category: v })} options={[['', 'Select category'], 'Complaint', 'Evidence', 'Account', 'Other']} /></Field>
            <Field label="Describe Your Issue" wide><textarea rows="3" value={form.message} onChange={set('message')} /></Field>
            <div className="wide"><Msg error={error} /><Msg ok={ok} /><button className="btn primary">Submit Request →</button></div>
          </form>
        </Card>
      </div>
    </>
  );
}

const FIELDS = [['name', 'Full Name'], ['email', 'Email Address', true], ['mobile', 'Mobile Number'], ['dob', 'Date of Birth'], ['gender', 'Gender'], ['city', 'City'], ['state', 'State'], ['country', 'Country']];

export function UserProfile() {
  const me = useLoad(api.profile);
  const stats = useLoad(api.complaints);
  const { items } = useNotes();
  const [form, setForm] = useState({});
  const [edit, setEdit] = useState(false);
  const [msg, setMsg] = useState({});
  useEffect(() => { if (me.data) setForm(me.data); }, [me.data]);
  const list = stats.data?.complaints || [];
  const save = () => api.saveProfile(form).then(() => { setEdit(false); setMsg({ ok: 'Profile saved.' }); me.reload(); }, (e) => setMsg({ error: e.message }));
  return (
    <>
      <Banner icon={User} title="My" accent="Profile" text="Manage your personal information and account details." />
      <Card title="Profile Overview" icon={User} action={<button className="btn small" onClick={() => setEdit(true)}>Edit Profile</button>}>
        <div className="person"><span className="avatar big"><User size={44} /></span><div><h3>{me.data?.name}</h3><p>{me.data?.email}<br />User ID: {me.data?.userId}<br />Member since {date(me.data?.joinedAt)}</p></div></div>
      </Card>
      <div className="grid two-one">
        <Card title="Account Activity Summary" className="wide">
          <Stats items={[[FileText, list.length, 'Total Complaints'], [CloudUpload, list.reduce((s, c) => s + (c.evidence?.length || 0), 0), 'Evidence Files'], [Bell, items.length, 'Notifications']]} />
        </Card>
        <Card title="Personal Information">
          <div className="form">
            {FIELDS.map(([k, text, locked]) => <Field key={k} label={text}><input type={k === 'dob' ? 'date' : 'text'} disabled={!edit || locked} value={form[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>)}
          </div>
        </Card>
        <Card title="Account Information" icon={ShieldCheck}>
          <Details items={[['User ID', me.data?.userId], ['Created', date(me.data?.joinedAt)], ['Account Status', 'Active']]} />
        </Card>
        <Card title="Security & Privacy" icon={Lock}><p>Password</p><PasswordButton /></Card>
      </div>
      <Msg {...msg} /><Msg error={me.error} />
      <div className="buttons end">
        <button className="btn" disabled={!edit} onClick={() => { setForm(me.data); setEdit(false); }}>Cancel</button>
        <button className="btn primary" disabled={!edit} onClick={save}>Save Changes →</button>
      </div>
    </>
  );
}

export function UserSettings() {
  return (
    <>
      <Banner icon={Cog} title="Account" accent="Settings" text="Manage your password and account." />
      <Card title="Security" icon={Lock}><Details items={[['Signed in as', getSession()?.email]]} /><PasswordButton /></Card>
      <Card title="Personal details" icon={User}><p>Edit your name, mobile number and address on your profile.</p><Link className="btn" to="/user/profile">Open Profile</Link></Card>
    </>
  );
}
