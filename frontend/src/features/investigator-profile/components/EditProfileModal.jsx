import React, { useState } from 'react';
import Modal from './Modal';
import { EDITABLE, validateProfile } from '../services/validation';
import { can, updateProfile } from '../services/profileService';

export default function EditProfileModal({ profile, onClose, onSaved }) {
  const [values, setValues] = useState(() => Object.fromEntries(EDITABLE.map((f) => [f.key, profile[f.key] || ''])));
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const connected = can('updateProfile');

  async function save(e) {
    e.preventDefault();
    if (saving || !connected) return;
    const found = validateProfile(values);
    setErrors(found); setFailure('');
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await updateProfile(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()])));
      await onSaved();
    } catch (err) { setFailure(err.message); setSaving(false); }
  }

  return (
    <Modal title="Edit Information" onClose={onClose}>
      <form onSubmit={save} noValidate>
        {EDITABLE.map((f) => (
          <label key={f.key}>{f.label}
            <input value={values[f.key]} aria-invalid={Boolean(errors[f.key])}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
            {errors[f.key] && <small className="prf-err">{errors[f.key]}</small>}
          </label>
        ))}
        <p className="prf-note">Email, department, designation and ID are managed by your administrator.</p>
        {!connected && <p className="prf-warn">Saving is not available yet: the API has no profile update endpoint.</p>}
        {failure && <p className="prf-warn" role="alert">{failure}</p>}
        <div className="prf-buttons">
          <button type="button" className="mdd-btn ghost" onClick={onClose}>Cancel</button>
          <button className="mdd-btn" disabled={!connected || saving}>{saving ? 'Saving…' : 'Save Changes'}</button>
        </div>
      </form>
    </Modal>
  );
}
