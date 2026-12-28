import React from 'react';
import Icon from './Icon';
import { formatMoney } from '../services/muleDetectionService';

export default function AccountInvestigationPreview({ accountId, details, activity, onInvestigate, onNetwork }) {
  const { data, loading, error, retry } = details;
  const na = 'Not available';
  return (
    <section className="mdd-card mdd-preview">
      <div className="mdd-title"><Icon name="users" size={30} /><h3>Account Investigation Preview</h3></div>
      {!accountId ? <p className="mdd-empty">Select an account in the table to preview it.</p> : (
        <div className="mdd-preview-body">
          <div className="mdd-identity">
            <span className="mdd-portrait"><Icon name="user" size={56} /></span>
            <dl>
              <dt>Account Reference:</dt><dd>{accountId}</dd>
              <dt>Risk Score:</dt><dd className="gold">{data ? `${data.riskScore} / 100` : loading ? '…' : na}</dd>
              <dt>Connected Accounts:</dt><dd>{activity ? activity.peers.size : na}</dd>
            </dl>
          </div>
          <div className="mdd-txinfo">
            <dl>
              <dt>Transaction Count:</dt><dd>{activity ? activity.count : na}</dd>
              <dt>Total Incoming:</dt><dd>{data ? formatMoney(data.totalIn) : loading ? '…' : na}</dd>
              <dt>Total Outgoing:</dt><dd>{data ? formatMoney(data.totalOut) : loading ? '…' : na}</dd>
            </dl>
            <span>AI Detection Explanation:</span>
            {error ? <p className="gold">{error} <button className="mdd-text-btn" onClick={retry}>Retry</button></p>
              : <p><i>{loading ? 'Loading…' : data?.reasons?.length ? data.reasons.join(' • ') : 'No reasons returned.'}</i></p>}
          </div>
          <div className="mdd-status">
            <span>Current Investigation Status:</span>
            <span className="mdd-pill">{na}</span>
          </div>
          <div className="mdd-actions">
            <button className="mdd-btn" onClick={() => onInvestigate(accountId)}>Investigate Account <Icon name="arrow" size={18} /></button>
            <button className="mdd-btn ghost" onClick={() => onNetwork(accountId)}>View Network <Icon name="arrow" size={18} /></button>
          </div>
        </div>
      )}
    </section>
  );
}
