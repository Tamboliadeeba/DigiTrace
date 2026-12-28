import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar.jsx';
import Topbar from '../components/Topbar.jsx';
import Breadcrumb from '../components/Breadcrumb.jsx';
import ComplaintHeader from '../components/ComplaintHeader.jsx';
import TransactionDetails from '../components/TransactionDetails.jsx';
import FraudDetails from '../components/FraudDetails.jsx';
import EvidenceUpload from '../components/EvidenceUpload.jsx';
import { Save, Send } from '../components/Icons.jsx';
import { createComplaint, getComplaint } from '../services/complaintService.js';
import { uploadEvidence } from '../services/evidenceService.js';
import { useNotifications } from '../hooks.js';
import './SubmitComplaint.css';

const EMPTY = {
  transactionId: '', amount: '', incidentDate: '', title: '', description: '',
  // UI only: not in the API contract, never sent
  transactionDate: '', paymentMethod: '', provider: '', recipient: '', category: '',
};

const localToday = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

function validate(f, today) {
  const e = {};
  if (!f.title.trim()) e.title = 'Please enter a complaint title.';
  if (!f.description.trim()) e.description = 'Please describe the incident.';
  if (!(Number(f.amount) > 0)) e.amount = 'Please enter an amount greater than 0.';
  if (!f.incidentDate) e.incidentDate = 'Please select the incident date.';
  else if (f.incidentDate > today) e.incidentDate = 'Incident date cannot be in the future.';
  return e;
}

export default function SubmitComplaint() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [items, setItems] = useState([]);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [complaint, setComplaint] = useState(null); // set once the complaint is created
  const [message, setMessage] = useState('');
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 768);
  const sending = useRef(false); // blocks double clicks before re-render
  const notifications = useNotifications();
  const today = localToday();

  const bind = (name) => ({
    id: name,
    value: form[name],
    error: errors[name],
    disabled: !!complaint,
    onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });

  const patchItem = (file, change) =>
    setItems((list) => list.map((it) => (it.file === file ? { ...it, ...change } : it)));

  async function uploadAll(complaintId) {
    let failed = 0;
    for (const { file, status } of items) {
      if (status === 'done') continue;
      patchItem(file, { status: 'uploading', progress: 0, error: '' });
      try {
        await uploadEvidence(complaintId, file, (progress) => patchItem(file, { progress }));
        patchItem(file, { status: 'done' });
      } catch (e) {
        failed += 1;
        patchItem(file, { status: 'failed', error: e.message });
      }
    }
    return failed;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (sending.current) return;
    setMessage('');

    let id = complaint?.complaintId;
    if (!id) {
      const found = validate(form, today);
      setErrors(found);
      if (Object.keys(found).length) return setMessage('Please correct the highlighted fields.');
      if (!confirmed) return setMessage('Please confirm that the information is accurate.');
    }

    sending.current = true;
    setBusy(true);
    try {
      if (!id) {
        const body = {
          title: form.title.trim(),
          description: form.description.trim(),
          amount: Number(form.amount),
          incidentDate: form.incidentDate,
        };
        if (form.transactionId.trim()) body.transactionId = form.transactionId.trim();
        const created = await createComplaint(body);
        id = created.complaintId;
        setComplaint(created);
      }
      const failed = await uploadAll(id);
      // confirm the saved status from the server
      try {
        setComplaint(await getComplaint(id));
      } catch { /* complaint is already saved; keep what we have */ }
      if (failed) setMessage(`${failed} file(s) could not be uploaded. Your complaint is saved; retry or remove them.`);
    } catch (err) {
      // status 0 = no response: the request may or may not have reached the server
      setMessage(err.status === 0 ? `${err.message} Check My Complaints before submitting again.` : err.message);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function reset() {
    setForm(EMPTY);
    setItems([]);
    setConfirmed(false);
    setComplaint(null);
    setMessage('');
  }

  const pending = items.some((it) => it.status !== 'done');

  return (
    <div className={`portal${collapsed ? ' collapsed' : ''}`}>
      <Sidebar unread={notifications.unread} />
      <div className="main">
        <Topbar onMenu={() => setCollapsed((c) => !c)} notifications={notifications} />
        <form className="content" onSubmit={handleSubmit} noValidate>
          <Breadcrumb />
          <ComplaintHeader />

          {complaint && (
            <div className="success" role="status">
              Complaint <b>{complaint.complaintId}</b> submitted. Status: <b>{complaint.status}</b>.{' '}
              <Link to="/user/complaints">View My Complaints</Link>
            </div>
          )}

          <TransactionDetails bind={bind} today={today} />
          <FraudDetails bind={bind} today={today} />
          <EvidenceUpload items={items} setItems={setItems} locked={busy} />

          {message && <p className="alert" role="alert">{message}</p>}

          <div className="actions">
            <label>
              <input type="checkbox" checked={confirmed} disabled={!!complaint}
                onChange={(e) => setConfirmed(e.target.checked)} />
              I confirm that the information provided is accurate.
            </label>
            <div>
              <button type="button" className="secondary" disabled title="Drafts need a backend API that does not exist yet">
                <Save /> Save as Draft (coming soon)
              </button>
              {complaint ? (
                <>
                  {pending && <button type="submit" className="primary" disabled={busy}>{busy ? 'Uploading…' : 'Retry Upload'}</button>}
                  <button type="button" className="secondary" disabled={busy} onClick={reset}>New Complaint</button>
                </>
              ) : (
                <button type="submit" className="primary" disabled={busy}>
                  <Send /> {busy ? 'Submitting…' : 'Submit Complaint'} <span>→</span>
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
