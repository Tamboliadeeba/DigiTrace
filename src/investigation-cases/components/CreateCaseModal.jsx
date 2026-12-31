import React, { useState } from 'react';
import Modal from './Modal';
import { createCase, isValidId } from '../casesApi';

export default function CreateCaseModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ complaintId: '', datasetId: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const payload = { complaintId: form.complaintId.trim(), datasetId: form.datasetId.trim() };
    if (!isValidId(payload.complaintId) || !isValidId(payload.datasetId)) {
      setError('Enter a valid Complaint ID and Dataset ID.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await createCase(payload);
      if (!result.caseId) throw new Error('The server did not confirm case creation.');
      onCreated(result);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const field = (key, label, example) => (
    <label className="ic-stack">
      {label}
      <input value={form[key]} placeholder={`e.g. ${example}`} required disabled={busy}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );

  return (
    <Modal title="Create New Case" onClose={onClose} busy={busy}>
      <form onSubmit={submit}>
        {field('complaintId', 'Complaint ID', 'CMP001')}
        {field('datasetId', 'Dataset ID', 'DS001')}
        {error && <p className="ic-error" role="alert">{error}</p>}
        <footer>
          <button type="button" className="ic-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="ic-btn ic-primary" disabled={busy}>{busy ? 'Creating…' : 'Create Case'}</button>
        </footer>
      </form>
    </Modal>
  );
}
