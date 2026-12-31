import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import { can, getLoginActivity } from '../services/profileService';
import { formatTime } from '../../mule-detection/services/muleDetectionService';

export default function LoginActivityModal({ onClose }) {
  const [state, setState] = useState({ loading: can('loginActivity') });
  const load = () => {
    setState({ loading: true });
    getLoginActivity().then((r) => setState({ rows: r.activity || [] })).catch((e) => setState({ error: e.message }));
  };
  useEffect(() => { if (can('loginActivity')) load(); }, []);

  return (
    <Modal title="Login Activity" onClose={onClose}>
      {!can('loginActivity') && <p className="prf-warn">Login history is not available: the API has no login-history endpoint.</p>}
      {state.loading && <p>Loading…</p>}
      {state.error && <p className="prf-warn">{state.error} <button className="mdd-text-btn" onClick={load}>Retry</button></p>}
      {state.rows?.length === 0 && <p>No login records.</p>}
      {state.rows?.length > 0 && (
        <div className="mdd-table-wrap"><table>
          <thead><tr><th>Time</th><th>Device</th><th>Result</th></tr></thead>
          <tbody>{state.rows.map((r) => (
            <tr key={r.at}><td>{formatTime(r.at)}</td><td>{r.device || 'Not available'}</td><td>{r.success ? 'Success' : 'Failed'}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Modal>
  );
}
