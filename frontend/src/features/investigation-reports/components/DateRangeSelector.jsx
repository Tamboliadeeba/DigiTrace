import React, { useState } from 'react';
import Icon from '../../mule-detection/components/Icon';

export default function DateRangeSelector({ from, to, onChange }) {
  const [open, setOpen] = useState(false);
  const label = from || to ? `${from || 'Start'} to ${to || 'Today'}` : 'Select Date Range';
  return (
    <div className="rpt-field">
      <span>Date Range</span>
      <div className="mdd-pop-wrap">
        <button type="button" className="rpt-control" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="calendar" size={18} /><span>{label}</span><Icon name="chevron" size={18} />
        </button>
        {open && (
          <div className="mdd-pop rpt-dates">
            <label>Start Date<input type="date" value={from} onChange={(e) => onChange({ from: e.target.value })} /></label>
            <label>End Date<input type="date" value={to} onChange={(e) => onChange({ to: e.target.value })} /></label>
            <div>
              <button type="button" className="mdd-btn small ghost" onClick={() => onChange({ from: '', to: '' })}>Clear</button>
              <button type="button" className="mdd-btn small" onClick={() => setOpen(false)}>Done</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
