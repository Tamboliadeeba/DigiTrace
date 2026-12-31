import React, { useState } from 'react';
import Icon from './Icons';
import { FEATURES } from '../config';
import { EMPTY_FILTERS } from '../hooks';

export default function Filters({ onSearch, busy }) {
  const [form, setForm] = useState(EMPTY_FILTERS);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const listOn = FEATURES.caseListEndpoint;
  const why = listOn ? undefined : 'Needs the proposed GET /api/cases endpoint';
  const custom = form.range === 'custom';
  const badRange = custom && form.from && form.to && form.from > form.to;

  const submit = (e) => {
    e.preventDefault();
    if (!badRange) onSearch(form);
  };

  return (
    <form className="ic-filters" onSubmit={submit} role="search">
      <label className="ic-field ic-grow">
        <Icon name="search" />
        <input value={form.search} onChange={set('search')} aria-label="Search cases"
          placeholder="Search by Case ID or Account Reference..." />
      </label>
      <label className="ic-field">
        <select value={form.status} onChange={set('status')} aria-label="Case status">
          <option value="">Case Status</option>
          <option value="OPEN">OPEN</option>
          <option value="CLOSED">CLOSED</option>
        </select>
      </label>
      <label className="ic-field" title={why}>
        <Icon name="shield" />
        <select value={form.riskLevel} onChange={set('riskLevel')} disabled={!listOn} aria-label="Risk level">
          <option value="">Risk Level</option>
          <option value="LOW">LOW (0–39)</option>
          <option value="MEDIUM">MEDIUM (40–69)</option>
          <option value="HIGH">HIGH (70–100)</option>
        </select>
      </label>
      <label className="ic-field" title={why}>
        <Icon name="calendar" />
        <select value={form.range} onChange={set('range')} disabled={!listOn} aria-label="Date range">
          <option value="">Select Date Range</option>
          <option value="7">Last 7 Days</option>
          <option value="30">Last 30 Days</option>
          <option value="90">Last 90 Days</option>
          <option value="custom">Custom Date Range</option>
        </select>
      </label>
      <button type="submit" className="ic-btn ic-primary" disabled={busy || badRange}>
        <Icon name="search" /> {busy ? 'Searching…' : 'Search'}
      </button>
      {custom && (
        <div className="ic-custom">
          <label>From <input type="date" value={form.from} onChange={set('from')} required /></label>
          <label>To <input type="date" value={form.to} onChange={set('to')} required /></label>
          {badRange && <span className="ic-error" role="alert">Start date must be before end date.</span>}
        </div>
      )}
    </form>
  );
}
