import { useCallback, useEffect, useState } from 'react';
import { Modal } from './ui';
import { settingsService } from '../services/settingsService';
import { dateTime } from '../../transaction-analysis/utils/format';

function useList(fetcher, key) {
  const [state, setState] = useState({ list: null, error: '' });
  const load = useCallback(async () => {
    try {
      const data = await fetcher();
      setState({ list: data[key], error: '' });
    } catch (e) {
      setState((s) => ({ ...s, error: e.message }));
    }
  }, [fetcher, key]);
  useEffect(() => { load(); }, [load]);
  return [state, load, setState];
}

export function SessionsModal({ onClose, onChanged }) {
  const [{ list, error }, load, setState] = useList(settingsService.sessions, 'sessions');
  const [busy, setBusy] = useState('');
  const revoke = async (id) => {
    if (!window.confirm('End this session? That device will be signed out.')) return;
    setBusy(id);
    try {
      await settingsService.revokeSession(id); // the server must check ownership
      await load();
      onChanged();
    } catch (e) {
      setState((s) => ({ ...s, error: e.message }));
    }
    setBusy('');
  };
  return (
    <Modal title="Active Sessions" onClose={onClose}>
      {error && <p className="dt-warn" role="alert">{error}</p>}
      {!list && !error && <p>Loading…</p>}
      {list?.length === 0 && <p>No active sessions.</p>}
      {list?.map((s) => (
        <div key={s.id} className="st-item">
          <span><b>{s.device || 'Unknown device'}</b><br />{[s.ip, s.lastActiveAt && dateTime(s.lastActiveAt)].filter(Boolean).join(' · ')}</span>
          {s.current ? <em>This session</em>
            : <button className="dt-btn ghost small" disabled={busy === s.id} onClick={() => revoke(s.id)}>End session</button>}
        </div>
      ))}
    </Modal>
  );
}

export function LoginHistoryModal({ onClose }) {
  const [{ list, error }] = useList(settingsService.loginHistory, 'entries');
  return (
    <Modal title="Recent Login Activity" onClose={onClose}>
      {error && <p className="dt-warn" role="alert">{error}</p>}
      {!list && !error && <p>Loading…</p>}
      {list?.length === 0 && <p>No login records.</p>}
      {list?.map((h, i) => (
        <div key={i} className="st-item">
          <span><b>{dateTime(h.at)}</b><br />{[h.device, h.ip].filter(Boolean).join(' · ')}</span>
          <em>{h.success === false ? 'Failed' : h.success ? 'Successful' : ''}</em>
        </div>
      ))}
    </Modal>
  );
}
