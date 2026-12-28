import { useState } from 'react';
import { Modal } from './ui';
import { settingsService } from '../services/settingsService';

export const passwordProblems = (next, current, confirm) => [
  next.length < 12 && 'At least 12 characters',
  !(/[a-z]/.test(next) && /[A-Z]/.test(next)) && 'Upper and lower case letters',
  !/\d/.test(next) && 'A number',
  !/[^A-Za-z0-9]/.test(next) && 'A symbol',
  next && next === current && 'Different from the current password',
  next !== confirm && 'New and confirmation passwords match',
].filter(Boolean);

export default function PasswordModal({ onClose, notify }) {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [state, setState] = useState({ busy: false, error: '' });
  const problems = passwordProblems(form.next, form.current, form.confirm);

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await settingsService.changePassword(form.current, form.next);
      notify('Password updated.');
      onClose(); // unmounting discards the typed passwords
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  return (
    <Modal title="Change Password" onClose={onClose}>
      <form onSubmit={submit}>
        {[['current', 'Current Password', 'current-password'], ['next', 'New Password', 'new-password'],
          ['confirm', 'Confirm New Password', 'new-password']].map(([k, label, auto]) => (
            <label key={k} className="st-stack">{label}
              <input type="password" required autoComplete={auto} value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
            </label>
        ))}
        {form.next && problems.length > 0 && <ul className="dt-warn">{problems.map((p) => <li key={p}>Required: {p}</li>)}</ul>}
        {state.error && <p className="dt-warn" role="alert">{state.error}</p>}
        <footer>
          <button type="button" className="dt-btn ghost" onClick={onClose}>Cancel</button>
          <button className="dt-btn" disabled={state.busy || !form.current || problems.length > 0}>Update Password</button>
        </footer>
      </form>
    </Modal>
  );
}
