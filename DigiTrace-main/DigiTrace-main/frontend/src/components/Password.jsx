import { useState } from 'react';
import { api } from '../api/index.js';
import { Field, Modal, Msg } from './ui.jsx';

export function PasswordButton() {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState({});
  async function submit(e) {
    e.preventDefault();
    const { currentPassword, newPassword, confirm } = Object.fromEntries(new FormData(e.target));
    if (newPassword !== confirm) return setMsg({ error: 'New passwords do not match.' });
    try {
      await api.changePassword({ currentPassword, newPassword });
      e.target.reset();
      setMsg({ ok: 'Password changed.' });
    } catch (err) { setMsg({ error: err.message }); }
  }
  return (
    <>
      <button type="button" className="btn" onClick={() => { setMsg({}); setOpen(true); }}>Change Password</button>
      {open && (
        <Modal title="Change Password" onClose={() => setOpen(false)}>
          <form onSubmit={submit} className="stack">
            <Field label="Current password"><input type="password" name="currentPassword" required autoComplete="current-password" /></Field>
            <Field label="New password (8+ characters)"><input type="password" name="newPassword" required minLength={8} autoComplete="new-password" /></Field>
            <Field label="Confirm new password"><input type="password" name="confirm" required autoComplete="new-password" /></Field>
            <Msg {...msg} />
            <button className="btn primary">Update Password</button>
          </form>
        </Modal>
      )}
    </>
  );
}
