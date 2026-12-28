import React from 'react';
import Icon from './Icon';

const STAGES = [
  ['bars', 'Account Activity Analysis', 'Analyse account transaction activity and financial movement.'],
  ['swap', 'Transaction Pattern Analysis', 'Examine transaction relationships and movement patterns.'],
  ['brain', 'Behavioural Feature Extraction', 'Evaluate available behavioural and account-level indicators.'],
  ['shield', 'AI/ML Risk Classification', 'Display the risk classification returned by the analysis service.'],
];
const TEXT = {
  PROCESSING: 'Analysis in progress. The service does not report individual stages.',
  COMPLETED: 'Analysis completed.',
  FAILED: 'Analysis failed.',
};

export default function DetectionEngine({ status }) {
  return (
    <section className={`mdd-card mdd-engine ${status === 'PROCESSING' ? 'busy' : ''}`}>
      <div className="mdd-title"><Icon name="chip" size={30} /><h3>AI-Powered Detection Engine</h3>
        <span className="mdd-engine-status">{TEXT[status] || 'Ready when a dataset is selected.'}</span></div>
      <ol>
        {STAGES.map(([icon, title, text], i) => (
          <React.Fragment key={title}>
            {i > 0 && <li className="mdd-flow" aria-hidden="true"><Icon name="arrow" size={32} /></li>}
            <li className="mdd-stage">
              <span className="mdd-orb"><Icon name={icon} size={34} /></span>
              <h4>{title}</h4><p>{text}</p>
            </li>
          </React.Fragment>
        ))}
      </ol>
    </section>
  );
}
