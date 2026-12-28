import { useState } from 'react';
import { ArrowLeftRight, Calendar, ChevronDown, Filter, Search, ShieldAlert, UserRound } from 'lucide-react';
import { EMPTY_FILTERS, LEVELS } from '../utils/transactions';
import { shortDay } from '../utils/format';

export default function TransactionFilters({ onApply }) {
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [dates, setDates] = useState(false);
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const badRange = draft.from && draft.to && draft.from > draft.to;
  const rangeText = draft.from || draft.to
    ? `${draft.from ? shortDay(draft.from) : 'Start'} – ${draft.to ? shortDay(draft.to) : 'End'}`
    : 'Select Date Range';

  const submit = (e) => {
    e.preventDefault();
    if (badRange) return;
    setDates(false);
    const { query, ...rest } = draft;
    onApply(rest);
  };
  const reset = () => { setDraft(EMPTY_FILTERS); const { query, ...rest } = EMPTY_FILTERS; onApply(rest); };

  return (
    <form className="dt-filters" onSubmit={submit}>
      <label className="dt-input"><Search size={20} />
        <input placeholder="Transaction ID..." value={draft.txn} onChange={set('txn')} />
      </label>
      <label className="dt-input"><UserRound size={20} />
        <input placeholder="Account Reference..." value={draft.account} onChange={set('account')} />
      </label>
      <div className="dt-pop-wrap">
        <button type="button" className="dt-input" onClick={() => setDates((v) => !v)} aria-expanded={dates}>
          <Calendar size={20} /><span>{rangeText}</span><ChevronDown size={16} />
        </button>
        {dates && (
          <div className="dt-pop dt-pop-small">
            <label>From<input type="date" value={draft.from} onChange={set('from')} /></label>
            <label>To<input type="date" value={draft.to} onChange={set('to')} /></label>
            {badRange && <p className="dt-warn">“From” must be on or before “To”.</p>}
          </div>
        )}
      </div>
      <label className="dt-input"><ShieldAlert size={20} />
        <select value={draft.risk} onChange={set('risk')} aria-label="Account risk level">
          <option value="All">Risk Level: All</option>
          {[...LEVELS].reverse().map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </label>
      <button type="submit" className="dt-btn" disabled={badRange}><Filter size={20} /> Apply Filters</button>
      <button type="button" className="dt-btn ghost" onClick={reset} aria-label="Reset filters" title="Reset filters">
        <ArrowLeftRight size={18} /> Reset
      </button>
    </form>
  );
}
