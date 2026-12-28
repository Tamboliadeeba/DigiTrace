import Icon from '../icons.jsx';
import { money, when } from './Graph.jsx';

const Rows = ({ rows }) => <dl className="rows">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

export default function Panel({ graph, account, edge, detail, error, onBack }) {
  if (edge) return (
    <section className="box side">
      <h2>Transaction Details</h2>
      <Rows rows={[['Transaction ID', edge.id], ['Source Account', edge.source], ['Destination Account', edge.target], ['Amount', money(edge.amount)], ['Timestamp', when(edge.timestamp)]]} />
      <button className="btn" onClick={onBack}>Back to account</button>
    </section>
  );
  if (!account) return <section className="box side"><h2><Icon name="user" />Selected Account</h2><p>Select an account in the graph.</p></section>;

  const incoming = graph.edges.filter((e) => e.target === account);
  const outgoing = graph.edges.filter((e) => e.source === account);
  const near = [...new Set([...incoming.map((e) => e.source), ...outgoing.map((e) => e.target)])].filter((id) => id !== account);
  const level = (id) => graph.nodes.find((n) => n.id === id)?.riskLevel;
  const list = (edges, key) => [...new Set(edges.map((e) => e[key]))].join(', ') || 'None';
  const sum = (edges) => money(edges.reduce((t, e) => t + Number(e.amount), 0));

  return (
    <section className="box side" aria-live="polite">
      <h2><Icon name="user" />Selected Account</h2>
      <p>Account Reference<strong>{account}</strong></p>
      {error && <p role="alert" className="warn">{error}</p>}
      {!detail && !error && <p>Loading account…</p>}
      <Rows rows={[['Account Holder', 'Not Available'], ['Bank / Provider', 'Not Available'],
        ['Risk Score', detail ? <span className={`pill ${detail.riskLevel}`}>{detail.riskScore} / 100</span> : '—'],
        ['Risk Category', detail?.riskLevel ?? level(account)], ['Total Incoming', detail ? money(detail.totalIn) : '—'],
        ['Total Outgoing', detail ? money(detail.totalOut) : '—'], ['Directly Connected Accounts', near.length]]} />
      {detail && <><h3>Detection Reasons</h3>{detail.reasons?.length ? detail.reasons.map((r) => <p key={r}>• {r}</p>) : <p>No reasons provided.</p>}</>}
      <h3>Connections in this graph</h3>
      <Rows rows={[[`Incoming (${incoming.length} transactions, ${sum(incoming)})`, list(incoming, 'source')],
        [`Outgoing (${outgoing.length} transactions, ${sum(outgoing)})`, list(outgoing, 'target')],
        ['Neighbours by risk', ['HIGH', 'MEDIUM', 'LOW'].map((r) => `${r} ${near.filter((id) => level(id) === r).length}`).join(', ')]]} />
      <small>A connection does not by itself prove fraud.</small>
    </section>
  );
}
