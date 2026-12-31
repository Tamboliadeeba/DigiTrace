import React from 'react';
import Icon from './Icon';
import { matchIndicators } from '../services/muleDetectionService';

export default function SuspiciousBehaviourIndicators({ accountId, reasons }) {
  return (
    <section className="mdd-card mdd-indicators">
      <div className="mdd-title"><Icon name="shield" size={30} /><h3>Suspicious Behaviour Indicators</h3></div>
      <ul>
        {matchIndicators(reasons).map((i) => (
          <li key={i.key} className={i.reasons.length ? 'on' : ''} title={i.reasons.join('\n')}>
            <Icon name={i.icon} size={28} className={i.icon === 'warning' ? 'gold' : ''} />
            <span>{i.label}</span>
            {i.reasons.length > 0 && <small>Supported</small>}
          </li>
        ))}
      </ul>
      <p className="mdd-hint">{accountId ? `“Supported” means a backend reason for ${accountId} mentions it.` : 'Select an account to see which indicators its reasons support.'}</p>
    </section>
  );
}
