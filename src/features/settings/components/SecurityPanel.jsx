import { useState } from 'react';
import { ChevronRight, Clock, Lock, Monitor, ShieldCheck, KeyRound, Users } from 'lucide-react';
import { Panel, Toggle } from './ui';
import PasswordModal from './PasswordModal';
import TwoFactorModal from './TwoFactorModal';
import { LoginHistoryModal, SessionsModal } from './SessionModals';
import { settingsService } from '../services/settingsService';
import { SERVER } from '../config';

const Row = ({ Icon, label, children }) => (
  <div className="st-row"><Icon size={28} className="dt-cyan" /><span>{label}</span>{children}</div>
);
const Unavailable = () => <em className="st-off">Unavailable</em>;

export default function SecurityPanel({ security, reload, sessions, reloadSessions, modal, setModal, notify }) {
  const [busy, setBusy] = useState(false);
  const close = () => setModal(null);

  const setVerification = async (enabled) => {
    setBusy(true);
    try {
      await settingsService.setLoginVerification(enabled);
      await reload();
      notify(`Login verification ${enabled ? 'enabled' : 'disabled'}.`);
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel Icon={ShieldCheck} title="Security & Authentication" className="st-security">
      <Row Icon={Lock} label="Change Password">
        <button className="dt-btn" disabled={!SERVER.password} onClick={() => setModal('password')}><Lock size={18} /> Update Password</button>
      </Row>
      <Row Icon={KeyRound} label="Two-Factor Authentication">
        {!security || !SERVER.twoFactor ? <Unavailable /> : null}
        {/* The switch only opens the verification flow; it changes after the server confirms. */}
        <Toggle label="Two-Factor Authentication" checked={!!security?.twoFactorEnabled}
          disabled={!security || !SERVER.twoFactor} onChange={() => setModal('2fa')} />
      </Row>
      <Row Icon={ShieldCheck} label="Login Verification">
        {!security || !SERVER.loginVerification ? <Unavailable /> : null}
        <Toggle label="Login Verification" checked={!!security?.loginVerification}
          disabled={!security || !SERVER.loginVerification || busy} onChange={setVerification} />
      </Row>
      <Row Icon={Monitor} label="Active Sessions">
        {SERVER.sessions ? (
          <button className="dt-link st-link" onClick={() => setModal('sessions')}>
            {sessions ? `${sessions.length} Session${sessions.length === 1 ? '' : 's'}` : 'View'} <ChevronRight size={18} />
          </button>
        ) : <Unavailable />}
      </Row>
      <Row Icon={Clock} label="Recent Login Activity">
        {SERVER.loginHistory
          ? <button className="dt-link st-link" onClick={() => setModal('history')}>View Activity <ChevronRight size={18} /></button>
          : <Unavailable />}
      </Row>
      <button className="dt-btn st-main-btn" disabled={!SERVER.sessions} onClick={() => setModal('sessions')}><Users size={20} /> Manage Sessions</button>
      {!Object.values([SERVER.password, SERVER.twoFactor, SERVER.sessions]).some(Boolean) && (
        <p className="st-note">These controls need backend endpoints that do not exist yet.</p>
      )}

      {modal === 'password' && <PasswordModal onClose={close} notify={notify} />}
      {modal === '2fa' && <TwoFactorModal enabled={security.twoFactorEnabled} onClose={close} reload={reload} notify={notify} />}
      {modal === 'sessions' && <SessionsModal onClose={close} onChanged={reloadSessions} />}
      {modal === 'history' && <LoginHistoryModal onClose={close} />}
    </Panel>
  );
}
