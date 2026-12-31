import { useEffect, useRef, useState } from 'react';
import { Modal } from './ui';
import { settingsService } from '../services/settingsService';

export default function TwoFactorModal({ enabled, onClose, reload, notify }) {
  const [secret, setSecret] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (enabled || started.current) return;
    started.current = true;
    settingsService.setup2fa().then((r) => setSecret(r.secret)).catch((e) => setError(e.message));
  }, [enabled]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (enabled) await settingsService.disable2fa(code, password);
      else await settingsService.verify2fa(code);
      await reload();
      notify(`Two-factor authentication ${enabled ? 'disabled' : 'enabled'}.`);
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={enabled ? 'Disable Two-Factor Authentication' : 'Enable Two-Factor Authentication'} onClose={onClose}>
      <form onSubmit={submit}>
        {!enabled && (
          <p>Add this key to your authenticator app, then enter the 6-digit code.<br />
            <code className="st-secret">{secret || 'Loading…'}</code></p>
        )}
        {enabled && (
          <label className="st-stack">Current Password
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        <label className="st-stack">6-digit code
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        </label>
        {error && <p className="dt-warn" role="alert">{error}</p>}
        <footer>
          <button type="button" className="dt-btn ghost" onClick={onClose}>Cancel</button>
          <button className="dt-btn" disabled={busy || code.length !== 6 || (!enabled && !secret)}>Verify</button>
        </footer>
      </form>
    </Modal>
  );
}
