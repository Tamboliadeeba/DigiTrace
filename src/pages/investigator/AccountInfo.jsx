// The body of the red Selected Account drawer. Used by Network Visualization and Case Details.
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Flag, Landmark, Share2, Tag, Users } from 'lucide-react';
import { Score } from '../../components/ui.jsx';
import { money } from '../../format.js';
import { KINDS, kindOf } from './NetworkMap.jsx';

export default function AccountInfo({ info, peers }) {
  const kind = KINDS[kindOf(info.riskLevel)];
  return (
    <>
      <div className="net-id"><span><Landmark size={36} /></span><div><small>Account Reference</small><strong>{info.accountId}</strong></div></div>
      <dl className="net-rows">{[
        [Users, 'Account Holder', info.accountHolder || 'Not available'],
        [Landmark, 'Bank / Provider', info.bankName || 'Not available'],
        [Tag, 'Risk Score', <Score value={info.riskScore} level={info.riskLevel} />],
        [AlertTriangle, 'Risk Category', kind.text],
        [ArrowDownToLine, 'Total Incoming', money(info.totalIn)],
        [ArrowUpFromLine, 'Total Outgoing', money(info.totalOut)],
        [Share2, 'Connected Accounts', peers],
        [Flag, 'Suspicious Activity', info.reasons?.length ? <span className="net-yes">Yes</span> : 'No'],
      ].map(([Icon, k, v]) => <div key={k}><dt><Icon size={17} />{k}</dt><dd>{v}</dd></div>)}</dl>
      {!!info.reasons?.length && <ul className="reasons">{info.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
    </>
  );
}
