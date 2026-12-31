import { Bell, BellRing, BriefcaseBusiness, FileText, Info, ShieldAlert, ArrowLeftRight } from 'lucide-react';
import { Panel, Toggle } from './ui';
import { SERVER } from '../config';

export const CATEGORIES = [
  ['highRisk', 'High-Risk Account Alerts', ShieldAlert],
  ['investigation', 'Investigation Updates', BellRing],
  ['suspicious', 'Suspicious Transaction Alerts', ArrowLeftRight],
  ['report', 'Report Generation Updates', FileText],
  ['caseAssigned', 'New Case Assignments', BriefcaseBusiness],
  ['system', 'System Notifications', Info],
];

export default function NotificationSettings({ data, onChange }) {
  return (
    <Panel Icon={Bell} title="Notification Settings" className="st-notify">
      <div className="st-toggles">
        {CATEGORIES.map(([key, label, Icon]) => {
          const mandatory = data?.mandatory?.includes(key);
          return (
            <div key={key} className="st-toggle-row">
              <Icon size={22} className="dt-cyan" />
              <span>{label}{mandatory && <small>Required by policy</small>}</span>
              <Toggle label={label} checked={!!data && (mandatory || !!data.preferences[key])}
                disabled={!data || mandatory} onChange={(v) => onChange(key, v)} />
            </div>
          );
        })}
      </div>
      {!data && (
        <p className="st-note">
          {SERVER.notifications ? 'Preferences could not be loaded.' : 'Not available yet: the server has no notification preference endpoint. You still receive all notifications.'}
        </p>
      )}
    </Panel>
  );
}
