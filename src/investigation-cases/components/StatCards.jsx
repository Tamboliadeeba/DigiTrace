import React from 'react';
import Icon from './Icons';
import { DASH } from '../utils';

const CARDS = [
  { key: 'totalCases', label: 'Total Cases', icon: 'file' },
  { key: 'activeCases', label: 'Active Cases', icon: 'play' },
  { key: 'underInvestigation', label: 'Under Investigation', icon: 'search' },
  { key: 'resolvedCases', label: 'Resolved Cases', icon: 'check', green: true },
];

export default function StatCards({ loading, data, error, onRetry }) {
  return (
    <>
      <section className="ic-stats" aria-busy={loading}>
        {CARDS.map(({ key, label, icon, green }) => {
          const value = data[key];
          const known = typeof value === 'number';
          return (
            <article key={key} className={`ic-panel ic-stat${green ? ' is-green' : ''}`}>
              <span className="ic-stat-icon"><Icon name={icon} size={44} /></span>
              <div>
                <strong>{loading ? '…' : known ? value.toLocaleString('en-IN') : DASH}</strong>
                <span>{label}</span>
                {!loading && !known && !error && <small>Needs backend support</small>}
              </div>
              {/* Neutral decoration: there is no historical data, so no trend is shown. */}
              <svg className="ic-wave" viewBox="0 0 120 30" aria-hidden="true">
                <path d="M0 27c20 0 25-6 40-6s18 4 32-3 16-2 26-8 14-7 22-9" />
              </svg>
            </article>
          );
        })}
      </section>
      {error && (
        <p className="ic-alert" role="alert">
          Statistics unavailable: {error} <button type="button" className="ic-link" onClick={onRetry}>Retry</button>
        </p>
      )}
    </>
  );
}
