// The body of the red Selected Account drawer. Used by Network Visualization and the Money Trail.
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Flag, Landmark, Share2, Tag, Users } from 'lucide-react';
import { Score } from '../../components/ui.jsx';
import { dateTime, money } from '../../format.js';
import { KINDS, kindOf } from './NetworkMap.jsx';

// One direction of the account's transfers. `other` is the account at the far end.
function Transfers({ title, heading, list, other }) {
  return (
    <section className="net-flow">
      <h4>{title} <span>{list.length}</span></h4>
      {list.length ? <table>
        <thead><tr><th>{heading}</th><th>Amount</th><th>Date &amp; Time</th></tr></thead>
        <tbody>{list.map((e) => <tr key={e.id}><td><b>{e[other]}</b><small>{e.id}</small></td><td>{money(e.amount)}</td><td>{dateTime(e.timestamp)}</td></tr>)}</tbody>
      </table> : <p>No {title.toLowerCase()} transactions.</p>}
    </section>
  );
}

export default function AccountInfo({ info, peers, edges, trail }) {
  const incoming = edges.filter((e) => e.target === info.accountId);
  const outgoing = edges.filter((e) => e.source === info.accountId);
  const total = (list) => list.reduce((s, e) => s + e.amount, 0);
  const kind = KINDS[kindOf(info.riskLevel)];
  return (
    <>
      <div className="net-id"><span><Landmark size={36} /></span><div><small>Account Reference</small><strong>{info.accountId}</strong></div></div>
      <dl className="net-rows">{[
        [Users, 'Account Holder', info.accountHolder || 'Not available'],
        [Landmark, 'Bank / Provider', info.bankName || 'Not available'],
        [Tag, 'Risk Score', <Score value={info.riskScore} level={info.riskLevel} />],
        [AlertTriangle, 'Risk Category', kind.text],
        [ArrowDownToLine, 'Total Incoming', money(trail ? total(incoming) : info.totalIn)],
        [ArrowUpFromLine, 'Total Outgoing', money(trail ? total(outgoing) : info.totalOut)],
        [Share2, 'Connected Accounts', peers],
        [Flag, 'Suspicious Activity', info.reasons?.length ? <span className="net-yes">Yes</span> : 'No'],
      ].map(([Icon, k, v]) => <div key={k}><dt><Icon size={17} />{k}</dt><dd>{v}</dd></div>)}</dl>
      {trail && <p className="net-note">Amounts, connections and tables cover this complaint’s money trail only.</p>}
      <Transfers title="Incoming" heading="Source" list={incoming} other="source" />
      <Transfers title="Outgoing" heading="Destination" list={outgoing} other="target" />
      {!!info.reasons?.length && <ul className="reasons">{info.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
    </>
  );
}
