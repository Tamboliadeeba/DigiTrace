import React from 'react';
import Icon from '../../mule-detection/components/Icon';

// The contract has no report statistics or report list endpoint.
const CARDS = [['file', 'Total Reports'], ['check', 'Generated Reports'], ['clock', 'Pending Reports'], ['eye', 'Reviewed Reports']];

export default function ReportStatisticsCards() {
  return (
    <section className="mdd-stats">
      {CARDS.map(([icon, title], i) => (
        <article key={title} className="mdd-card mdd-stat">
          <Icon name={icon} size={52} />
          <div><strong className="na">Not Available</strong><span>{title}</span><small>Needs a reports API</small></div>
          <svg className={`mdd-spark ${i === 3 ? 'gold' : ''}`} viewBox="0 0 110 55" aria-hidden="true">
            <path d="M2 53l14-9 10 3 14-13 11 2 13-6 10 3 13-17 9 3 12-17" fill="none" stroke="currentColor" strokeWidth="2.500" />
          </svg>
        </article>
      ))}
    </section>
  );
}
