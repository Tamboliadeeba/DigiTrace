import React, { useEffect, useRef } from 'react';
import Icon from './Icon';
import CaseCreator from './CaseCreator';
import { formatMoney, formatTime } from '../services/muleDetectionService';

export default function AccountDetailsPanel({ datasetId, accountId, details, activity, graph, onClose, onOpenAccount, onNetwork, notify }) {
  const close = useRef(null);
  useEffect(() => {
    close.current.focus();
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);
  const { data, loading, error, retry } = details;
  const levels = new Map((graph?.nodes || []).map((n) => [n.id, n.riskLevel]));
  const edges = [...(activity?.edges || [])].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  return (
    <div className="mdd-overlay" onClick={onClose}>
      <aside className="mdd-panel" role="dialog" aria-modal="true" aria-label={`Account ${accountId}`} onClick={(e) => e.stopPropagation()}>
        <div className="mdd-title"><Icon name="users" /><h3>{accountId}</h3>
          <button ref={close} className="mdd-icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        {loading && <p>Loading account details…</p>}
        {error && <p className="gold">{error} <button className="mdd-text-btn" onClick={retry}>Retry</button></p>}
        {data && (
          <>
            <div className="mdd-facts">
              <div><span>Risk Score</span><b className="gold">{data.riskScore}</b></div>
              <div><span>Risk Level</span><b className="gold">{data.riskLevel}</b></div>
              <div><span>Total Incoming</span><b>{formatMoney(data.totalIn)}</b></div>
              <div><span>Total Outgoing</span><b>{formatMoney(data.totalOut)}</b></div>
            </div>
            <h4>Detection reasons</h4>
            {data.reasons?.length ? <ul>{data.reasons.map((r) => <li key={r}>{r}</li>)}</ul> : <p>No reasons returned.</p>}
          </>
        )}
        <h4>Connected accounts ({activity?.peers.size ?? 0})</h4>
        <div className="mdd-chips">
          {[...(activity?.peers || [])].map((p) => (
            <button key={p} onClick={() => onOpenAccount(p)}>{p}<small>{levels.get(p) || '—'}</small></button>
          ))}
        </div>
        <h4>Transactions ({edges.length})</h4>
        <div className="mdd-table-wrap">
          <table className="mdd-tx">
            <thead><tr><th>ID</th><th>From</th><th>To</th><th>Amount</th><th>Time</th></tr></thead>
            <tbody>{edges.map((e) => (
              <tr key={e.id}><td>{e.id}</td><td>{e.source}</td><td>{e.target}</td><td>{formatMoney(e.amount)}</td><td>{formatTime(e.timestamp)}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <CaseCreator datasetId={datasetId} notify={notify} />
        <button className="mdd-btn ghost" onClick={() => onNetwork(accountId)}>View Network <Icon name="arrow" size={18} /></button>
      </aside>
    </div>
  );
}
