import { useEffect, useState } from 'react';
import { ArrowRight, TriangleAlert } from 'lucide-react';
import CardHeader from './CardHeader';
import { getPrefs } from '../../shared/preferences';
import { count, dateTime, money } from '../utils/format';

export const RiskPill = ({ level }) => <span className={`dt-pill ${level || ''}`}>{level || 'N/A'}</span>;

export default function SuspiciousTransactions({ edges, risks, selectedId, onView, showAll, onShowAll, riskFiltered, emptyText }) {
  const PAGE = getPrefs().rowsPerPage;
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [edges]);
  const pages = Math.max(1, Math.ceil(edges.length / PAGE));
  const rows = edges.slice(page * PAGE, (page + 1) * PAGE);

  return (
    <section className="dt-card dt-table-card">
      <CardHeader Icon={TriangleAlert} title="Suspicious Transactions" gold>
        {!riskFiltered && (
          <label className="dt-check">
            <input type="checkbox" checked={showAll} onChange={(e) => onShowAll(e.target.checked)} /> Show all transactions
          </label>
        )}
      </CardHeader>
      <p className="dt-caption left">
        {riskFiltered || showAll ? 'Showing transactions that match your filters.' : 'Showing transactions with a HIGH or MEDIUM risk account.'}
        {' '}Risk shown is of the accounts, not of the transaction.
      </p>
      {!rows.length ? <div className="dt-empty">{emptyText}</div> : (
        <>
          <div className="dt-table-scroll">
            <table>
              <thead>
                <tr><th>Transaction ID</th><th>Sender Account</th><th>Receiver Account</th><th>Amount</th>
                  <th>Date &amp; Time</th><th>Risk (Sender → Receiver)</th><th>Action</th></tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id} className={e.id === selectedId ? 'selected' : ''}>
                    <td data-label="Transaction ID">{e.id}</td>
                    <td data-label="Sender">{e.source}</td>
                    <td data-label="Receiver">{e.target}</td>
                    <td data-label="Amount">{money(e.amount)}</td>
                    <td data-label="Date & Time">{dateTime(e.timestamp)}</td>
                    <td data-label="Account risk"><RiskPill level={risks.get(e.source)} /> → <RiskPill level={risks.get(e.target)} /></td>
                    <td><button className="dt-btn small" onClick={() => onView(e)}>View Transaction <ArrowRight size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="dt-pager">
            <span>{count(edges.length)} transactions</span>
            <button className="dt-range" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page + 1} of {pages}</span>
            <button className="dt-range" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </>
      )}
    </section>
  );
}
