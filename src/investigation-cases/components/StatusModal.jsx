import React, { useState } from 'react';
import Modal from './Modal';
import { updateCaseStatus } from '../casesApi';

export default function StatusModal({ caseId, current, onClose, onUpdated }) {
  const next = current === 'OPEN' ? 'CLOSED' : 'OPEN';
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await updateCaseStatus(caseId, { status: next, remark: remark.trim() });
      onUpdated(result);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Confirm status change" onClose={onClose} busy={busy}>
      <form onSubmit={submit}>
        <p>Change case <strong>{caseId}</strong> from <strong>{current}</strong> to <strong>{next}</strong>?</p>
        <label className="ic-stack">
          Remark (optional)
          <textarea rows="3" maxLength="500" value={remark} disabled={busy} onChange={(e) => setRemark(e.target.value)} />
        </label>
        {error && <p className="ic-error" role="alert">{error}</p>}
        <footer>
          <button type="button" className="ic-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="ic-btn ic-primary" disabled={busy}>{busy ? 'Saving…' : `Mark as ${next}`}</button>
        </footer>
      </form>
    </Modal>
  );
}
