import { CircleCheck, LayoutGrid, Mail, Search, TriangleAlert, X } from 'lucide-react';
import { TYPES } from '../utils/alerts';

export default function AlertFilterToolbar({ filters, onChange, can }) {
  const set = (patch) => onChange({ ...filters, ...patch });
  const views = [
    ['all', 'All Alerts', LayoutGrid, true],
    ['unread', 'Unread', Mail, true],
    ['critical', 'Critical', TriangleAlert, can.severity, 'Needs a severity field'],
    ['resolved', 'Resolved', CircleCheck, can.status, 'Needs a status field'],
  ];
  const missing = [
    !can.severity && 'Critical', !can.status && 'Resolved', !can.type && 'Alert Type', !can.date && 'Date',
  ].filter(Boolean);

  return (
    <div className="al-toolbar-wrap">
      <div className="al-toolbar">
        {views.map(([key, label, Icon, enabled, why]) => (
          <button key={key} className={`al-chip ${filters.view === key ? 'active' : ''}`} disabled={!enabled}
            aria-pressed={filters.view === key} title={enabled ? '' : why} onClick={() => set({ view: key })}>
            <Icon size={20} className={key === 'critical' ? 'dt-gold' : ''} /> {label}
          </button>
        ))}
        <span className="al-sep" />
        <label className="dt-input al-select">
          <select value={filters.type} disabled={!can.type} aria-label="Filter by alert type"
            onChange={(e) => set({ type: e.target.value })}>
            <option value="">Filter by Alert Type</option>
            {Object.entries(TYPES).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label className="dt-input al-select">
          <select value={filters.date} disabled={!can.date} aria-label="Filter by date"
            onChange={(e) => set({ date: e.target.value })}>
            <option value="">Filter by Date</option>
            <option value="today">Today</option>
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="custom">Custom Date Range</option>
          </select>
        </label>
        <label className="dt-input al-searchbox">
          <Search size={20} />
          <input value={filters.query} onChange={(e) => set({ query: e.target.value })} aria-label="Search alerts"
            placeholder={can.caseId ? 'Search alerts or case ID...' : 'Search alerts...'} />
          {filters.query && (
            <button type="button" className="dt-icon-btn" aria-label="Clear search" onClick={() => set({ query: '' })}>
              <X size={16} />
            </button>
          )}
        </label>
      </div>
      {filters.date === 'custom' && (
        <div className="al-dates">
          <label>From <input type="date" value={filters.from} onChange={(e) => set({ from: e.target.value })} /></label>
          <label>To <input type="date" value={filters.to} onChange={(e) => set({ to: e.target.value })} /></label>
          {filters.from && filters.to && filters.from > filters.to && <span className="dt-warn">“From” is after “To”.</span>}
        </div>
      )}
      {missing.length > 0 && (
        <p className="dt-caption left">Unavailable because the server does not send the required data: {missing.join(', ')}.</p>
      )}
    </div>
  );
}
