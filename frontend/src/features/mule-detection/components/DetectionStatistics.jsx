import React from 'react';
import Icon from './Icon';

function Card({ icon, tone, value, label, loading, note }) {
  const unavailable = value === null || value === undefined;
  return (
    <article className="mdd-card mdd-stat">
      <Icon name={icon} size={56} className={tone} />
      <div>
        {loading ? <span className="mdd-spin" aria-label="Loading" />
          : <strong className={unavailable ? 'na' : ''}>{unavailable ? 'Not Available' : value.toLocaleString('en-IN')}</strong>}
        <span>{label}</span>
        {note && <small>{note}</small>}
      </div>
      {/* Decoration only; it does not plot data. */}
      <svg className={`mdd-spark ${tone}`} viewBox="0 0 110 55" aria-hidden="true">
        <path d="M2 53l14-9 10 3 14-13 11 2 13-6 10 3 13-17 9 3 12-17" fill="none" stroke="currentColor" strokeWidth="2.500" />
      </svg>
    </article>
  );
}

export default function DetectionStatistics({ accounts, loading }) {
  const high = accounts ? accounts.filter((a) => a.riskLevel === 'HIGH').length : null;
  return (
    <section className="mdd-stats">
      <Card icon="users" value={accounts?.length} label="Accounts Analysed" loading={loading} />
      <Card icon="warning" tone="gold" value={high} label="High-Risk Accounts Requiring Review" loading={loading} />
      <Card icon="shield" value={high} label="High-Risk Accounts" loading={loading} />
      <Card icon="search" value={null} label="Accounts Under Review" note="No review status in current API" />
    </section>
  );
}
