import React from 'react';
import Icon from './Icons';
import { DASH, riskLevel } from '../utils';

export function RiskBadge({ score }) {
  const level = riskLevel(score);
  if (!level) return DASH;
  return <span className={`ic-badge risk-${level}`} title={`${level} risk`}>{score}/100</span>;
}

export function StatusBadge({ status }) {
  if (!status) return DASH;
  return (
    <span className={`ic-badge status-${status}`}>
      <Icon name={status === 'CLOSED' ? 'lock' : 'check'} size={14} /> {status}
    </span>
  );
}
