import React, { useState } from 'react';
import Modal from './Modal';
import { PASSWORD_RULES, validatePassword } from '../services/validation';
import { can, changePassword } from '../services/profileService';

const FIELDS = [['current', 'Current Password', 'current-password'], ['next', 'New Password', 'new-password'],
  ['confirm', 'Confirm New Password', 'new-password']];
const EMPTY = { current: '', next: '', confirm: '' };

// Passwords live only in this component's memory and are gone when it closes.
export default function ChangePasswordModal({ onClose, onDone }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const connected = can('password');

  async function submit(e) {
    e.preventDefault();
    if (saving || !connected) return;
    const found = validatePassword(values);
    setErrors(found); setFailure('');
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await changePassword(values.current, values.next);
      setValues(EMPTY);
      onDone();
    } catch (err) { setFailure(err.message); setSaving(false); }
  }

  return (
    <Modal title="Change Password" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {FIELDS.map(([key, label, auto]) => (
          <label key={key}>{label}
            <input type="password" autoComplete={auto} value={values[key]} aria-invalid={Boolean(errors[key])}
              onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
            {errors[key] && <small className="prf-err">{errors[key]}</small>}
          </label>
        ))}
        <ul className="prf-rules">
          {PASSWORD_RULES.map(([text, ok]) => <li key={text} className={ok(values.next) ? 'ok' : ''}>{ok(values.next) ? '✓' : '○'} {text}</li>)}
        </ul>
        {!connected && <p className="prf-warn">Your password cannot be changed here yet: the API has no password endpoint.</p>}
        {failure && <p className="prf-warn" role="alert">{failure}</p>}
        <div className="prf-buttons">
          <button type="button" className="mdd-btn ghost" onClick={onClose}>Cancel</button>
          <button className="mdd-btn" disabled={!connected || saving}>{saving ? 'Updating…' : 'Update Password'}</button>
        </div>
      </form>
    </Modal>
  );
}
