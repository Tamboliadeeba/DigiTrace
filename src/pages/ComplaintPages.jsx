import { useState } from 'react';
import { complaintService, evidenceService } from '../services/dataServices.js';
import { Card, ComplaintRows, ErrorBox, Skeleton, StatusBadge, inr, useApi } from '../components/ui.jsx';

const EMPTY = { title: '', description: '', amount: '', transactionId: '', incidentDate: '' };
const MAX_BYTES = 5 * 1024 * 1024;

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export function ComplaintSubmission() {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setResult(null);
    const amount = Number(form.amount);
    if (Object.values(form).some((v) => !v.trim())) return setError('Please fill in all fields.');
    if (!(amount > 0)) return setError('Amount must be greater than zero.');
    setBusy(true);
    try {
      setResult(await complaintService.create({
        title: form.title.trim(),
        description: form.description.trim(),
        amount,
        transactionId: form.transactionId.trim(),
        incidentDate: form.incidentDate
      }));
      setForm(EMPTY);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card icon="filePlus" title="Submit Complaint" className="page">
      {result && (
        <div className="message success" role="status">
          <span>Complaint {result.complaintId} created. <StatusBadge status={result.status} /></span>
          <a href={`#/evidence/${encodeURIComponent(result.complaintId)}`}>Upload evidence</a>
        </div>
      )}
      {error && <ErrorBox message={error} />}
      <form onSubmit={submit} noValidate>
        <label>Title<input value={form.title} onChange={set('title')} required /></label>
        <label>Description<textarea rows="5" value={form.description} onChange={set('description')} required /></label>
        <label>Amount (₹)<input type="number" min="0" step="0.01" value={form.amount} onChange={set('amount')} required /></label>
        <label>Transaction ID<input value={form.transactionId} onChange={set('transactionId')} required /></label>
        <label>Incident date<input type="date" max={today()} value={form.incidentDate} onChange={set('incidentDate')} required /></label>
        <button className="btn primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit Complaint'}</button>
      </form>
    </Card>
  );
}

export function ComplaintList() {
  const { data, error, loading, reload } = useApi((s) => complaintService.list(s));
  return (
    <Card icon="folder" title="My Complaints" className="page">
      {loading ? <Skeleton rows={5} /> : error ? <ErrorBox message={error} onRetry={reload} /> :
        data.complaints.length ? <ComplaintRows complaints={data.complaints} /> : (
          <div className="empty">
            <p>No complaints submitted yet.</p>
            <a className="btn primary" href="#/submit">Submit a Complaint</a>
          </div>
        )}
    </Card>
  );
}

export function ComplaintDetails({ id }) {
  const { data: c, error, loading, reload } = useApi((s) => complaintService.get(id, s), [id]);
  return (
    <Card icon="file" title={`Complaint ${id}`} link="All complaints" to="#/complaints" className="page">
      {loading ? <Skeleton rows={5} /> : error ? <ErrorBox message={error} onRetry={reload} /> : (
        <>
          <h3>{c.title} <StatusBadge status={c.status} /></h3>
          <p>{c.description}</p>
          <dl>
            <dt>Amount</dt><dd>{inr(c.amount)}</dd>
            <dt>Transaction ID</dt><dd>{c.transactionId}</dd>
            <dt>Incident date</dt><dd>{c.incidentDate}</dd>
          </dl>
          <h3>Evidence</h3>
          {c.evidence?.length ? (
            <ul className="files">
              {c.evidence.map((e) => <li key={e.evidenceId}>{e.fileName} <small>{e.evidenceId}</small></li>)}
            </ul>
          ) : <p>No evidence uploaded yet.</p>}
          <a className="btn secondary" href={`#/evidence/${encodeURIComponent(c.complaintId)}`}>Upload Evidence</a>
        </>
      )}
    </Card>
  );
}

function checkFile(file) {
  if (!file) return 'Choose a file.';
  if (!/\.(png|jpe?g|pdf)$/i.test(file.name)) return 'Only PNG, JPG or PDF files are allowed.';
  if (file.size > MAX_BYTES) return 'File is larger than 5 MB.';
  return '';
}

export function EvidenceUpload({ initialId }) {
  const list = useApi((s) => complaintService.list(s));
  const [complaintId, setComplaintId] = useState(initialId);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function submit(e) {
    e.preventDefault();
    const input = e.target.elements.file;
    setResult(null);
    const problem = !complaintId ? 'Select a complaint.' : checkFile(file);
    setError(problem);
    if (problem) return;
    setProgress(0);
    try {
      setResult(await evidenceService.upload(complaintId, file, setProgress));
      setFile(null);
      input.value = '';
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(null);
    }
  }

  return (
    <Card icon="upload" title="Upload Evidence" className="page">
      {result && <div className="message success" role="status">Uploaded {result.fileName} ({result.evidenceId}).</div>}
      {error && <ErrorBox message={error} />}
      {list.loading ? <Skeleton /> : list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> :
        !list.data.complaints.length ? (
          <div className="empty">
            <p>No complaints submitted yet.</p>
            <a className="btn primary" href="#/submit">Submit a Complaint</a>
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>Complaint
              <select value={complaintId} onChange={(e) => setComplaintId(e.target.value)}>
                <option value="">Select a complaint</option>
                {list.data.complaints.map((c) => (
                  <option key={c.complaintId} value={c.complaintId}>{c.complaintId}: {c.title}</option>
                ))}
              </select>
            </label>
            <label>File (PNG, JPG or PDF, up to 5 MB)
              <input name="file" type="file" accept=".png,.jpg,.jpeg,.pdf"
                onChange={(e) => {
                  const chosen = e.target.files[0] || null;
                  setFile(chosen);
                  setError(chosen ? checkFile(chosen) : '');
                }} />
            </label>
            {progress !== null && (
              <div className="progress" role="progressbar" aria-valuenow={progress}>
                <div style={{ width: `${progress}%` }} />
              </div>
            )}
            <button className="btn primary" disabled={progress !== null}>
              {progress !== null ? `Uploading ${progress}%` : 'Upload'}
            </button>
          </form>
        )}
    </Card>
  );
}
