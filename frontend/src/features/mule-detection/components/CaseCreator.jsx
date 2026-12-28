import React, { useEffect, useState } from 'react';
import { createCase, getComplaintsUnderReview } from '../services/caseService';

const KEY = 'digitrace.cases';
const made = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

/* A case needs a real complaint ID, so the investigator picks one from the backend.
   Nothing is created until the button is pressed. */
export default function CaseCreator({ datasetId, notify }) {
  const [complaints, setComplaints] = useState(null);
  const [error, setError] = useState(null);
  const [choice, setChoice] = useState('');
  const [cases, setCases] = useState(made);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getComplaintsUnderReview().then((r) => setComplaints(r.complaints || [])).catch((e) => setError(e.message));
  }, []);

  const existing = cases[`${datasetId}|${choice}`];

  async function submit() {
    setSaving(true);
    try {
      const r = await createCase(choice, datasetId);
      const next = { ...made(), [`${datasetId}|${choice}`]: r.caseId };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
      setCases(next);
      notify('success', `Case ${r.caseId} created (${r.status}).`);
    } catch (e) { notify('error', e.message); }
    finally { setSaving(false); }
  }

  return (
    <div className="mdd-case">
      <h4>Create investigation case</h4>
      {error && <p className="gold">{error}</p>}
      {!error && !complaints && <p>Loading complaints…</p>}
      {complaints?.length === 0 && <p>No complaints are under review, so a case cannot be created yet.</p>}
      {complaints?.length > 0 && (
        <>
          <select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label="Complaint">
            <option value="">Select a complaint under review</option>
            {complaints.map((c) => <option key={c.complaintId} value={c.complaintId}>{c.complaintId} · {c.userName} · ₹{c.amount}</option>)}
          </select>
          <button className="mdd-btn" disabled={!choice || saving || Boolean(existing)} onClick={submit}>
            {existing ? `Case ${existing} created` : saving ? 'Creating…' : `Create case with ${datasetId}`}
          </button>
        </>
      )}
    </div>
  );
}
