import { useState } from 'react';
import Icon from '../icons.jsx';
import { uploadEvidence } from './service.js';

export const STATUS = { SUBMITTED: 'Submitted', UNDER_REVIEW: 'Under Review', RESOLVED: 'Resolved', REJECTED: 'Rejected' };
export const money = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN')}`);
export const day = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const Badge = ({ status }) => <span className={`badge ${status}`}>{STATUS[status] ?? status}</span>;

export function Progress({ status }) {
  if (status === 'REJECTED') return <p className="rejected"><Icon name="alert" />This complaint was rejected.</p>;
  const done = { SUBMITTED: 1, UNDER_REVIEW: 2, RESOLVED: 4 }[status] ?? 0;
  return (
    <ol className="progress">
      {['Complaint Submitted', 'Under Review', 'Investigation', 'Resolved'].map((s, i) => (
        <li key={s} className={i < done ? 'done' : ''}><span>{i < done ? '✓' : ''}</span>{s}</li>
      ))}
    </ol>
  );
}

export function Details({ item, onClose, onUploaded }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function upload(e) {
    const input = e.target, file = input.files[0];
    if (!file) return;
    input.value = '';
    if (!['image/png', 'image/jpeg', 'application/pdf'].includes(file.type)) return setMessage('Choose a PNG, JPG or PDF file.');
    if (file.size > 5 * 1024 * 1024) return setMessage('The file must be 5 MB or smaller.');
    setBusy(true); setMessage('Uploading…');
    try {
      const added = await uploadEvidence(item.complaintId, file);
      onUploaded(item.complaintId, added);
      setMessage('Evidence uploaded.');
    } catch (err) { setMessage(err.message); }
    setBusy(false);
  }
  const fields = [['Complaint ID', item.complaintId], ['Title', item.title], ['Description', item.description],
    ['Transaction ID', item.transactionId], ['Amount', money(item.amount)], ['Incident date', day(item.incidentDate)],
    ['Status', STATUS[item.status] ?? item.status], ['Remark', item.remark]];
  return (
    <div className="overlay" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="box modal" role="dialog" aria-modal="true" aria-label="Complaint details">
        <button className="btn" autoFocus onClick={onClose}>Close</button>
        <h2>Complaint details</h2>
        <dl>{fields.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <Progress status={item.status} />
        <h3>Evidence</h3>
        {!item.evidence ? <p>Evidence could not be loaded.</p> : item.evidence.length === 0 ? <p>No evidence uploaded yet.</p>
          : <ul>{item.evidence.map((v) => <li key={v.evidenceId}>{v.fileName}</li>)}</ul>}
        <label>Add evidence (PNG, JPG or PDF, max 5 MB)
          <input type="file" accept=".png,.jpg,.jpeg,.pdf" disabled={busy} onChange={upload} /></label>
        <p role="status">{message}</p>
      </div>
    </div>
  );
}
