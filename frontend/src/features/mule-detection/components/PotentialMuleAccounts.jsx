import React, { useState } from 'react';
import Icon from './Icon';
import { formatMoney } from '../services/muleDetectionService';

const LABEL = { HIGH: 'High Risk', MEDIUM: 'Medium Risk', LOW: 'Low Risk' };
const PAGE = 8;

export default function PotentialMuleAccounts({ accounts, activity, loading, processing, search, selectedId, onSelect, onView }) {
  const [risk, setRisk] = useState('HIGH');
  const [asc, setAsc] = useState(false);
  const [page, setPage] = useState(0);
  const q = search.trim().toLowerCase();
  const rows = (accounts || [])
    .filter((a) => risk === 'ALL' || a.riskLevel === risk)
    .filter((a) => !q || a.accountId.toLowerCase().includes(q)
      || activity.get(a.accountId)?.edges.some((e) => String(e.id).toLowerCase().includes(q)))
    .sort((a, b) => (asc ? a.riskScore - b.riskScore : b.riskScore - a.riskScore));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages - 1);

  let empty = null;
  if (processing) empty = 'Analysis is processing. Results will appear here.';
  else if (loading) empty = 'Loading accounts…';
  else if (!accounts) empty = 'No results yet. Select a dataset and run detection analysis.';
  else if (!rows.length) empty = q ? 'No account or transaction matches your search.' : 'No accounts at this risk level.';

  return (
    <section className="mdd-card mdd-accounts">
      <div className="mdd-title">
        <Icon name="list" size={28} /><h3>Potential Mule Accounts</h3>
        <select value={risk} onChange={(e) => { setRisk(e.target.value); setPage(0); }} aria-label="Filter by risk level">
          <option value="HIGH">High risk</option><option value="MEDIUM">Medium risk</option>
          <option value="LOW">Low risk</option><option value="ALL">All levels</option>
        </select>
      </div>
      <div className="mdd-table-wrap">
        <table>
          <thead><tr>
            <th>Account Reference</th><th>Transaction Count</th><th>Transaction Volume</th>
            <th><button className="mdd-text-btn" onClick={() => setAsc(!asc)}>Risk Score {asc ? '↑' : '↓'}</button></th>
            <th>Detection Category</th><th>Detection Date</th><th>Action</th>
          </tr></thead>
          <tbody>
            {empty ? <tr><td colSpan="7" className="mdd-empty">{empty}</td></tr>
              : rows.slice(at * PAGE, at * PAGE + PAGE).map((a) => {
                const act = activity.get(a.accountId);
                return (
                  <tr key={a.accountId} className={a.accountId === selectedId ? 'selected' : ''} onClick={() => onSelect(a.accountId)}>
                    <td data-label="Account">{a.accountId}</td>
                    <td data-label="Transactions">{act?.count ?? 0}</td>
                    <td data-label="Volume">{formatMoney(act?.volume ?? 0)}</td>
                    <td data-label="Risk Score"><span className="mdd-pill">{a.riskScore}</span></td>
                    <td data-label="Category">{LABEL[a.riskLevel] || a.riskLevel}</td>
                    <td data-label="Detected" title="The current API does not provide a detection date">Not available</td>
                    <td><button className="mdd-btn small" onClick={(e) => { e.stopPropagation(); onView(a.accountId); }}>
                      View Details <Icon name="arrow" size={14} /></button></td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mdd-pager">
          <button className="mdd-btn small ghost" disabled={at === 0} onClick={() => setPage(at - 1)}>Previous</button>
          <span>Page {at + 1} of {pages}</span>
          <button className="mdd-btn small ghost" disabled={at === pages - 1} onClick={() => setPage(at + 1)}>Next</button>
        </div>
      )}
    </section>
  );
}
