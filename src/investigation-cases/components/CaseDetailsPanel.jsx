import React from 'react';
import Icon from './Icons';
import { RiskBadge, StatusBadge } from './Badges';
import { DASH, formatDate } from '../utils';

const Row = ({ label, children }) => (
  <div className="ic-row"><dt>{label}</dt><dd>{children ?? DASH}</dd></div>
);

export default function CaseDetailsPanel({ caseId, data, loading, error, onRetry, onDetails, onReport, onStatus, reportBusy }) {
  return (
    <section className="ic-panel" id="ic-case-details">
      <h2 className="ic-heading"><Icon name="info" size={28} /> Case Details</h2>
      {!caseId && <p className="ic-empty">Select a case with “View Case” to see its details.</p>}
      {loading && <p className="ic-empty" role="status">Loading case {caseId}…</p>}
      {error && (
        <p className="ic-empty ic-error" role="alert">
          {error} <button type="button" className="ic-link" onClick={onRetry}>Retry</button>
        </p>
      )}
      {data && !loading && !error && (
        <div className="ic-details">
          <span className="ic-orb"><Icon name="folder" size={52} /></span>
          <dl>
            <Row label="Case ID">{data.caseId}</Row>
            <Row label="Account Reference">{data.accountReference}</Row>
            <Row label="Risk Score"><RiskBadge score={data.riskScore} /></Row>
            <Row label="Fraud Category">{data.fraudCategory}</Row>
          </dl>
          <dl>
            <Row label="Transaction Count">{data.transactionCount}</Row>
            <Row label="Investigation Status"><StatusBadge status={data.status} /></Row>
            <Row label="Assigned Investigator">{data.assignedInvestigator}</Row>
            <Row label="Created Date">{formatDate(data.createdAt)}</Row>
          </dl>
          <div className="ic-actions">
            <p>Last Updated : {formatDate(data.updatedAt, true)}</p>
            <div>
              <button type="button" className="ic-btn" onClick={onDetails}><Icon name="eye" /> View Details</button>
              <button type="button" className="ic-btn" onClick={onReport} disabled={reportBusy}>
                <Icon name="file" /> {reportBusy ? 'Preparing…' : 'Generate Report'}
              </button>
              <button type="button" className="ic-btn" onClick={onStatus}>
                <Icon name={data.status === 'OPEN' ? 'lock' : 'check'} />
                {data.status === 'OPEN' ? 'Close Case' : 'Reopen Case'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
