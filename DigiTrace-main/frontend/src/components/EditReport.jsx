// The "Edit Report" dialog. Only the investigator's own text can be changed here.
import { useRef, useState } from 'react';
import { api } from '../api/index.js';
import { Field, Modal, Msg } from './ui.jsx';

export const UNSAVED = 'You have unsaved changes. Discard them?';

// [name, label, most characters, rows]
const FIELDS = [
  ['title', 'Report title', 150, 1],
  ['findings', 'Investigation findings', 5000, 5],
  ['reasons', 'Reason for suspicion', 5000, 5],
  ['remarks', 'Investigator remarks', 5000, 4],
  ['recommendedAction', 'Recommended action', 5000, 3],
  ['conclusion', 'Investigation conclusion', 5000, 3],
];

// `initial` is the saved text. `draftRemarks` is text typed on the page but not saved yet.
export function EditReport({ caseId, initial, version, draftRemarks, onSaved, onClose, onConflict }) {
  const [start] = useState({ initial, version: draftRemarks?.version ?? version });
  const [form, setForm] = useState(() => ({ ...initial, ...(draftRemarks && { remarks: draftRemarks.text }) }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sending = useRef(false);
  const changed = FIELDS.map(([name]) => name).filter((name) => form[name] !== start.initial[name]);
  const dirty = changed.length > 0;

  function close() {
    if (!sending.current && (!dirty || window.confirm(UNSAVED))) onClose();
  }
  async function submit(e) {
    e.preventDefault();
    if (sending.current || !dirty) return;
    sending.current = true;
    setBusy(true); setError('');
    try {
      const body = { version: start.version };
      changed.forEach((name) => { body[name] = form[name]; });
      onSaved(await api.saveReport(caseId, body));
    } catch (err) {
      setError(err.message);
      if (err.status === 409) onConflict();
    }
    sending.current = false;
    setBusy(false);
  }

  return (
    <Modal title={`Edit Report – ${caseId}`} onClose={close}>
      <form className="stack" onSubmit={submit}>
        <p className="hint">Complaint details, account and transaction IDs and risk scores are read-only. Clear the title, findings or reasons to restore the system text.</p>
        {FIELDS.map(([name, text, max, rows]) => {
          const props = { value: form[name], maxLength: max, disabled: busy, onChange: (e) => setForm({ ...form, [name]: e.target.value }) };
          return <Field key={name} label={text}>{rows === 1 ? <input {...props} /> : <textarea rows={rows} {...props} />}</Field>;
        })}
        <Msg error={error} />
        <div className="actions modal-actions">
          <button type="button" className="btn" disabled={busy} onClick={close}>Cancel</button>
          <button className="btn primary" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save Changes'}</button>
        </div>
      </form>
    </Modal>
  );
}
