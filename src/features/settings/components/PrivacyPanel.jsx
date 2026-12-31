import { Lock, ShieldCheck } from 'lucide-react';
import { Panel } from './ui';
import { PRIVACY_POLICY_URL, SERVER } from '../config';

export default function PrivacyPanel({ name, investigatorId, onSessions }) {
  return (
    <Panel Icon={ShieldCheck} title="Privacy & Access Control" className="st-privacy">
      <div className="st-privacy-body">
        <dl>
          <dt>Account Access Information</dt>
          <dd>{[name, investigatorId].filter(Boolean).join(' • ') || 'Not available'}</dd>
          <dt>Data Privacy Information</dt>
          <dd>Handle investigation data only as your DigiTrace policy permits.{' '}
            {PRIVACY_POLICY_URL && <a href={PRIVACY_POLICY_URL}>Privacy policy</a>}</dd>
          <dt>Authorized Session Management</dt>
          <dd>{SERVER.sessions
            ? <button className="dt-link" onClick={onSessions}>Manage authorized devices and sessions</button>
            : 'Not available yet.'}</dd>
        </dl>
        <Lock size={58} className="dt-cyan st-lock" />
      </div>
    </Panel>
  );
}
