import React from 'react';
import Icon from './Icons';
import { RiskBadge, StatusBadge } from './Badges';
import { FEATURES } from '../config';
import { DASH, formatDate } from '../utils';

const COLUMNS = ['Case ID', 'Account Reference', 'Fraud Category', 'Risk Score',
  'Assigned Investigator', 'Created Date', 'Status', 'Action'];

export default function CasesTable({ rows, loading, error, page, totalPages, onPage, onView, selectedId, onRetry }) {
  let message = null;
  if (loading) message = 'Loading cases…';
  else if (error) {
    message = (
      <span className="ic-error" role="alert">
        {error}{' '}
        {FEATURES.caseListEndpoint && <button type="button" className="ic-link" onClick={onRetry}>Retry</button>}
      </span>
    );
  } else if (!rows.length) message = 'No cases match.';

  return (
    <section className="ic-panel">
      <h2 className="ic-heading"><Icon name="list" size={28} /> All Investigation Cases</h2>
      {!FEATURES.caseListEndpoint && (
        <p className="ic-note">
          The full case list needs a backend endpoint that is not in API Contract v1. This table shows
          cases you create or open by Case ID during this visit.
        </p>
      )}
      <div className="ic-scroll">
        <table>
          <thead><tr>{COLUMNS.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>
            {message ? (
              <tr><td colSpan={COLUMNS.length} className="ic-empty">{message}</td></tr>
            ) : rows.map((r) => (
              <tr key={r.caseId} className={r.caseId === selectedId ? 'is-selected' : undefined}>
                <td>{r.caseId}</td>
                <td>{r.accountReference || DASH}</td>
                <td>{r.fraudCategory || DASH}</td>
                <td><RiskBadge score={r.riskScore} /></td>
                <td>{r.assignedInvestigator || DASH}</td>
                <td>{formatDate(r.createdAt)}</td>
                <td><StatusBadge status={r.status} /></td>
                <td>
                  <button type="button" className="ic-btn ic-small" onClick={() => onView(r.caseId, r)}>
                    View Case <Icon name="arrow" size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <nav className="ic-pages" aria-label="Pagination">
          <button type="button" className="ic-btn ic-small" disabled={page <= 1 || loading} onClick={() => onPage(page - 1)}>Previous</button>
          <span>Page {page} of {totalPages}</span>
          <button type="button" className="ic-btn ic-small" disabled={page >= totalPages || loading} onClick={() => onPage(page + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}
