import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, CloudUpload, FilePlus2, FileText, List, Plus, Send, Trash2 } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Badge, Banner, Card, Details, Field, Modal, Msg, Select, Stats, Table } from '../../components/ui.jsx';
import { date, dateTime, fileSize, money } from '../../format.js';
import { paymentItems } from '../../complaint.js';

const MAX = 5 * 1024 * 1024;
const CATEGORIES = ['UPI Fraud', 'Unauthorized Transaction', 'Phishing', 'Fake Payment Request', 'Other'];
const check = (f) => (!/\.(pdf|png|jpe?g)$/i.test(f.name) ? `${f.name}: only PDF, PNG or JPG is allowed.`
  : f.size > MAX ? `${f.name}: larger than 5 MB.` : !f.size ? `${f.name}: file is empty.` : '');

function Drop({ files, setFiles, onError }) {
  const add = (list) => {
    const next = [...list];
    const bad = next.map(check).find(Boolean);
    onError(bad || '');
    setFiles((old) => [...old, ...next.filter((f) => !check(f))]);
  };
  return (
    <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}>
      <CloudUpload size={40} />
      <p>Drag &amp; drop your files here, or</p>
      <label className="btn primary">Browse Files<input type="file" multiple hidden accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => { add(e.target.files); e.target.value = ''; }} /></label>
      <small>Supported formats: PDF, PNG, JPG · Maximum 5 MB per file</small>
      {files.map((f, i) => <span key={i} className="chip">{f.name} ({fileSize(f.size)})<button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((l) => l.filter((_, j) => j !== i))}>×</button></span>)}
    </div>
  );
}

const EMPTY = { transactionId: '', transactionDate: '', amount: '', paymentMethod: '', bankName: '', recipientName: '', recipientUPIId: '', recipientAccountDetails: '', category: '', incidentDate: '', title: '', description: '' };
const DRAFT = 'digitrace.draft';
const readDraft = () => {
  try {
    // Drafts saved before this change used "bank" and "recipient".
    const { bank, recipient = '', ...saved } = JSON.parse(localStorage.getItem(DRAFT)) || {};
    const old = recipient.includes('@') ? { recipientUPIId: recipient } : { recipientAccountDetails: recipient };
    return { ...EMPTY, ...(bank && { bankName: bank }), ...(recipient && old), ...saved };
  } catch { return EMPTY; }
};
// Which recipient fields apply to the chosen payment method.
const usesUpi = (method) => !['IMPS', 'NEFT', 'RTGS'].includes(method);
const usesAccount = (method) => method !== 'UPI';

export function SubmitComplaint() {
  const [form, setForm] = useState(readDraft);
  const [files, setFiles] = useState([]);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [created, setCreated] = useState('');
  const [busy, setBusy] = useState(false);
  const today = new Date().toLocaleDateString('en-CA');
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));
  const bind = (k) => ({ value: form[k], onChange: set(k), disabled: !!created });
  const choose = (k, text, options) => <Field label={text}><Select value={form[k]} onChange={set(k)} disabled={!!created} options={[['', `Select ${text.toLowerCase()}`], ...options]} /></Field>;

  async function submit(e) {
    e.preventDefault();
    setError(''); setOk('');
    const title = form.title.trim() || form.category;
    if (!created) {
      if (!(Number(form.amount) > 0)) return setError('Enter the transaction amount.');
      if (!form.incidentDate || form.incidentDate > today) return setError('Choose an incident date that is not in the future.');
      if (!title) return setError('Choose a fraud category or enter a complaint title.');
      if (!form.description.trim()) return setError('Describe what happened.');
      if (!sure) return setError('Please confirm that the information is accurate.');
    }
    setBusy(true);
    let id = created;
    try {
      if (!id) {
        const body = { ...form, title, amount: Number(form.amount), description: form.description.trim() };
        if (!usesUpi(form.paymentMethod)) delete body.recipientUPIId;
        if (!usesAccount(form.paymentMethod)) delete body.recipientAccountDetails;
        Object.keys(body).forEach((k) => body[k] === '' && delete body[k]);
        id = (await api.createComplaint(body)).complaintId;
        setCreated(id);
        localStorage.removeItem(DRAFT);
      }
      const left = [];
      let problem = '';
      for (const f of files) {
        try { await api.uploadEvidence(id, f); } catch (err) { left.push(f); problem = err.message; }
      }
      setFiles(left);
      if (left.length) setError(`${id} is saved, but ${left.length} file(s) failed: ${problem} Press Submit to retry.`);
      else setOk(`Complaint ${id} submitted successfully.`);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }
  const saveDraft = () => { localStorage.setItem(DRAFT, JSON.stringify(form)); setOk('Draft saved on this device (files are not included).'); };

  return (
    <form onSubmit={submit} noValidate>
      <Banner icon={FilePlus2} title="Submit a" accent="Complaint" text="Provide details about the suspicious transaction to report a financial fraud incident." />
      <Card title="1. Transaction Details">
        <div className="form">
          <Field label="Transaction ID (optional)"><input {...bind('transactionId')} placeholder="Enter transaction ID" /></Field>
          <Field label="Transaction Date"><input type="date" max={today} {...bind('transactionDate')} /></Field>
          <Field label="Transaction Amount (₹)"><input type="number" min="1" {...bind('amount')} placeholder="Enter amount" /></Field>
          {choose('paymentMethod', 'Payment Method', ['UPI', 'IMPS', 'NEFT', 'RTGS', 'Card', 'Other'])}
          {choose('bankName', 'Bank / Payment Provider', ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Paytm', 'PhonePe', 'Google Pay', 'Other'])}
          <Field label="Recipient Name (optional)"><input {...bind('recipientName')} maxLength={200} placeholder="Enter recipient name" /></Field>
          {usesUpi(form.paymentMethod) && <Field label="Recipient UPI ID (optional)"><input {...bind('recipientUPIId')} maxLength={100} placeholder="name@bank" /></Field>}
          {usesAccount(form.paymentMethod) && <Field label="Recipient Account Details (optional)"><input {...bind('recipientAccountDetails')} maxLength={200} placeholder="Account number, IFSC or reference" /></Field>}
        </div>
      </Card>
      <Card title="2. Fraud Details">
        <div className="form">
          {choose('category', 'Fraud Category', CATEGORIES)}
          <Field label="Incident Date"><input type="date" max={today} {...bind('incidentDate')} /></Field>
          <Field label="Complaint Title (optional if a category is chosen)" wide><input {...bind('title')} placeholder="Short title" /></Field>
          <Field label="Incident Description" wide><textarea rows="4" {...bind('description')} placeholder="Describe what happened…" /></Field>
        </div>
      </Card>
      <Card title="3. Upload Supporting Evidence"><Drop files={files} setFiles={setFiles} onError={setError} /></Card>
      <Msg error={error} /><Msg ok={ok} />
      <Card className="actions">
        <label className="check"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />I confirm that the information provided is accurate.</label>
        {ok && created ? <Link className="btn primary" to={`/user/complaints?q=${created}`}>Track complaint →</Link> : <>
          <button type="button" className="btn" onClick={saveDraft} disabled={!!created}>Save as Draft</button>
          <button className="btn primary" disabled={busy}><Send size={16} />{busy ? 'Submitting…' : 'Submit Complaint'}</button>
        </>}
      </Card>
    </form>
  );
}

const STEPS = ['Submitted', 'Under Review', 'Resolved'];
function Timeline({ status }) {
  const at = { SUBMITTED: 0, UNDER_REVIEW: 1, RESOLVED: 2, REJECTED: 2 }[status];
  return <ol className="steps">{STEPS.map((s, i) => <li key={s} className={i <= at ? 'done' : ''}>{i === 2 && status === 'REJECTED' ? 'Rejected' : s}</li>)}</ol>;
}

export function MyComplaints() {
  const [params] = useSearchParams();
  const { data, error } = useLoad(api.complaints);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [category, setCategory] = useState('');
  const [picked, setPicked] = useState('');
  const [full, setFull] = useState(null);
  const all = data?.complaints || [];
  const term = (q || params.get('q') || '').toLowerCase();
  const day = (c) => (c.createdAt || c.incidentDate || '').slice(0, 10);
  const rows = all.filter((c) => (!term || `${c.complaintId} ${c.title}`.toLowerCase().includes(term))
    && (!status || c.status === status) && (!from || day(c) >= from) && (!category || c.category === category));
  const sel = rows.find((c) => c.complaintId === picked) || rows[0];
  const count = (s) => (data ? all.filter((c) => c.status === s).length : null);
  const view = (id) => api.complaint(id).then(setFull, (e) => setFull({ error: e.message }));
  return (
    <>
      <Banner icon={List} title="My" accent="Complaints" text="View and track the status of all your submitted complaints.">
        <Link className="btn primary" to="/user/submit"><Plus size={16} />Submit New Complaint</Link>
      </Banner>
      <Stats items={[[FileText, data && all.length, 'Total Complaints'], [Clock, count('UNDER_REVIEW'), 'Under Review'], [CheckCircle2, count('RESOLVED'), 'Resolved'], [AlertTriangle, count('SUBMITTED'), 'Pending', true]]} />
      <div className="filters">
        <input aria-label="Search complaints" placeholder="Search by Complaint ID…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Status" value={status} onChange={setStatus} options={[['', 'All Status'], ['SUBMITTED', 'Submitted'], ['UNDER_REVIEW', 'Under Review'], ['RESOLVED', 'Resolved'], ['REJECTED', 'Rejected']]} />
        <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <Select aria-label="Category" value={category} onChange={setCategory} options={[['', 'All Fraud Categories'], ...CATEGORIES]} />
      </div>
      <Msg error={error} />
      <Card title="All Submitted Complaints" icon={FileText}>
        <Table head={['Complaint ID', 'Fraud Category', 'Reported Date', 'Amount', 'Status', 'Action']} selected={sel?.complaintId} onRow={setPicked}
          rows={rows.map((c) => [c.complaintId, c.complaintId, c.category || c.title, date(day(c)), money(c.amount), <Badge value={c.status} />,
            <button className="btn small" onClick={() => view(c.complaintId)}>View Details →</button>])} empty={data ? 'No complaints match.' : 'Loading…'} />
      </Card>
      {sel && (
        <Card title="Selected Complaint Overview">
          <div className="overview">
            <Details items={[['Complaint ID', sel.complaintId], ['Category', sel.category || sel.title], ['Amount', money(sel.amount)], ['Submitted', date(day(sel))]]} />
            <Timeline status={sel.status} />
          </div>
        </Card>
      )}
      {full && (
        <Modal title={full.complaintId || 'Complaint'} onClose={() => setFull(null)}>
          <Msg error={full.error} />
          {!full.error && <>
            <Details items={[['Title', full.title], ['Amount', money(full.amount)], ['Transaction ID', full.transactionId], ...paymentItems(full), ['Incident Date', date(full.incidentDate)], ['Status', <Badge value={full.status} />], ['Description', full.description], ['Investigator remark', full.remark], ['Evidence', full.evidence?.map((e) => e.fileName).join(', ') || 'None']]} />
            <Link className="btn primary" to={`/user/evidence?complaint=${full.complaintId}`}>Add evidence</Link>
          </>}
        </Modal>
      )}
    </>
  );
}

export function UploadEvidence() {
  const [params] = useSearchParams();
  const list = useLoad(api.complaints);
  const [id, setId] = useState(params.get('complaint') || '');
  const detail = useLoad(() => (id ? api.complaint(id) : Promise.resolve(null)), [id]);
  const [files, setFiles] = useState([]);
  const [note, setNote] = useState('');
  const [sure, setSure] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const evidence = detail.data?.evidence || [];
  const clear = () => { setFiles([]); setNote(''); setSure(false); setError(''); setOk(''); };

  async function upload() {
    setOk('');
    if (!id) return setError('Choose a complaint first.');
    if (!files.length) return setError('Add at least one file.');
    if (!sure) return setError('Please confirm the files are relevant.');
    setBusy(true);
    const left = [];
    let problem = '';
    for (const f of files) {
      try { await api.uploadEvidence(id, f, note.trim()); } catch (e) { left.push(f); problem = e.message; }
    }
    setFiles(left);
    setError(problem);
    if (!left.length) { setOk('Evidence uploaded.'); setNote(''); setSure(false); }
    detail.reload();
    setBusy(false);
  }
  const remove = (e) => window.confirm(`Delete ${e.fileName}?`) && api.deleteEvidence(id, e.evidenceId).then(detail.reload, (err) => setError(err.message));

  return (
    <>
      <Banner icon={CloudUpload} title="Upload Supporting" accent="Evidence" text="Upload documents and transaction records to support your complaint." />
      <div className="grid one-two">
        <Card title="Select Complaint" icon={FileText}>
          <p>Select the complaint for this evidence.</p>
          <Select aria-label="Complaint" value={id} onChange={(v) => { setId(v); clear(); }}
            options={[['', 'Choose Complaint ID'], ...(list.data?.complaints || []).map((c) => [c.complaintId, `${c.complaintId} – ${c.title}`])]} />
        </Card>
        <Drop files={files} setFiles={setFiles} onError={setError} />
      </div>
      <Card title="Uploaded Evidence">
        <Table head={['File Name', 'File Size', 'Upload Date', 'Action']} empty={id ? 'No files uploaded yet.' : 'Select a complaint to see its evidence.'}
          rows={evidence.map((e) => [e.evidenceId, e.fileName, fileSize(e.size), dateTime(e.uploadedAt),
            <button className="icon-btn" aria-label={`Delete ${e.fileName}`} onClick={() => remove(e)}><Trash2 size={16} /></button>])} />
      </Card>
      <Card title="Evidence Description">
        <textarea rows="2" aria-label="Evidence description" placeholder="Briefly describe what these files show…" value={note} onChange={(e) => setNote(e.target.value)} />
        <label className="check"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />I confirm these files are relevant to the selected complaint.</label>
      </Card>
      <Msg error={error || list.error || detail.error} /><Msg ok={ok} />
      <div className="buttons end">
        <button className="btn" onClick={clear}>Cancel</button>
        <button className="btn primary" onClick={upload} disabled={busy}><CloudUpload size={16} />{busy ? 'Uploading…' : 'Upload Evidence'}</button>
      </div>
    </>
  );
}
