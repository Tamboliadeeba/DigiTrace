import { useState } from 'react';
import { Doc, Clock, Check, Cross, Warning } from './Icons.jsx';

export const STATUS = {
  SUBMITTED: Warning,
  UNDER_REVIEW: Clock,
  RESOLVED: Check,
  REJECTED: Cross,
};

function Option({ complaint }) {
  const Icon = STATUS[complaint.status] || Doc;
  return (
    <>
      <Icon size={20} className={`s-${complaint.status}`} />
      <span>{complaint.complaintId} – {complaint.status}</span>
    </>
  );
}

export default function ComplaintSelector({ complaints, loading, error, selected, onSelect, onRetry, disabled }) {
  const [open, setOpen] = useState(false);
  const current = complaints.find((c) => c.complaintId === selected);

  return (
    <section className="ev-card selector">
      <h3><Doc size={30} /> Select Complaint</h3>
      <p>Select the complaint associated with the evidence you want to submit.</p>

      <div onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
        <button type="button" className="select-btn" aria-expanded={open}
          disabled={disabled || loading || complaints.length === 0} onClick={() => setOpen(!open)}>
          {current ? <Option complaint={current} /> : <span>{loading ? 'Loading complaints…' : 'Choose Complaint ID'}</span>}
          <b aria-hidden="true">⌄</b>
        </button>
        {open && !disabled && (
          <ul className="options-list">
            {complaints.map((c) => (
              <li key={c.complaintId}>
                <button type="button" className={c.complaintId === selected ? 'on' : ''}
                  onClick={() => { onSelect(c.complaintId); setOpen(false); }}>
                  <Option complaint={c} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && (
        <p className="err">{error} <button type="button" className="link-btn" onClick={onRetry}>Try again</button></p>
      )}
      {!loading && !error && complaints.length === 0 && (
        <p className="gold">No complaints found. Submit a fraud complaint before uploading evidence.</p>
      )}
    </section>
  );
}
