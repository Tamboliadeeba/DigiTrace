import React, { useRef, useState } from 'react';
import Icon from '../../mule-detection/components/Icon';
import DateRangeSelector from './DateRangeSelector';
import { REPORT_TYPES, SECTIONS, typeOf } from '../services/reportTemplates';
import { knownCases } from '../services/casesService';

const MANUAL = '__manual__';
const STATE_TEXT = { idle: '', validating: 'Validating…', processing: 'Processing…', completed: 'Completed', failed: 'Failed' };

export default function GenerateReportForm({ onGenerate }) {
  const [cases] = useState(knownCases);
  const [f, setF] = useState({ choice: cases.length ? '' : MANUAL, caseId: '', datasetId: '', accountId: '',
    type: 'ACCOUNT', from: '', to: '', sections: SECTIONS.map((s) => s.key) });
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const busy = useRef(false);
  const set = (patch) => { setF((v) => ({ ...v, ...patch })); setError(''); setState('idle'); };
  const type = typeOf(f.type);
  const known = cases.find((c) => c.caseId === f.choice);

  async function submit(e) {
    e.preventDefault();
    if (busy.current) return;
    const caseId = f.choice === MANUAL ? f.caseId.trim() : f.choice;
    const datasetId = f.choice === MANUAL ? f.datasetId.trim() : known?.datasetId;
    const accountId = f.accountId.trim();
    const sections = f.sections.filter((s) => type.allows.includes(s));
    const problem = (!caseId && 'Select or enter a Case ID.')
      || (type.needsAccount && !accountId && 'This report type needs an Account Reference.')
      || (accountId && !/^[\w.-]{2,64}$/.test(accountId) && 'Account Reference has invalid characters.')
      || (f.from && f.to && f.from > f.to && 'Start date cannot be later than end date.')
      || (!sections.length && 'Select at least one report section.');
    if (problem) { setError(problem); setState('failed'); return; }
    busy.current = true; setError('');
    try {
      await onGenerate({ caseId, datasetId, complaintId: known?.complaintId, accountId, type: f.type,
        from: f.from, to: f.to, sections }, setState);
      setState('completed');
    } catch (err) { setError(err.message); setState('failed'); }
    finally { busy.current = false; }
  }
  const working = state === 'validating' || state === 'processing';

  return (
    <form className="mdd-card rpt-form" onSubmit={submit} noValidate>
      <div className="mdd-title rpt-head"><Icon name="filePlus" size={32} /><h3>Generate New Investigation Report</h3>
        <span className="mdd-engine-status" aria-live="polite">{STATE_TEXT[state]}</span></div>
      <fieldset disabled={working}>
        <div className="rpt-fields">
          <div className="rpt-field">
            <label htmlFor="rpt-case">Case ID</label>
            <select id="rpt-case" className="rpt-control" value={f.choice} onChange={(e) => set({ choice: e.target.value })}>
              <option value="">Select Case ID</option>
              {cases.map((c) => <option key={c.caseId} value={c.caseId}>{c.caseId} (dataset {c.datasetId})</option>)}
              <option value={MANUAL}>Enter a case ID…</option>
            </select>
            {f.choice === MANUAL && (
              <div className="rpt-manual">
                <input className="rpt-control" value={f.caseId} onChange={(e) => set({ caseId: e.target.value })} placeholder="Case ID" aria-label="Case ID value" />
                <input className="rpt-control" value={f.datasetId} onChange={(e) => set({ datasetId: e.target.value })} placeholder="Its dataset ID" aria-label="Dataset ID" />
              </div>
            )}
            {!cases.length && <small>No cases available to list in this browser. Enter the ID.</small>}
          </div>
          <div className="rpt-field">
            <label htmlFor="rpt-acc">Account Reference</label>
            <input id="rpt-acc" className="rpt-control" value={f.accountId} onChange={(e) => set({ accountId: e.target.value })} placeholder="Enter Account Reference..." />
          </div>
          <div className="rpt-field">
            <label htmlFor="rpt-type">Report Type</label>
            <select id="rpt-type" className="rpt-control" value={f.type} onChange={(e) => set({ type: e.target.value })}>
              {REPORT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </div>
          <DateRangeSelector from={f.from} to={f.to} onChange={set} />
        </div>
        <div className="rpt-sections" role="group" aria-label="Report sections">
          {SECTIONS.map((s) => {
            const allowed = type.allows.includes(s.key);
            return (
              <label key={s.key} className={allowed ? '' : 'off'} title={allowed ? '' : 'Not part of this report type'}>
                <input type="checkbox" disabled={!allowed} checked={allowed && f.sections.includes(s.key)}
                  onChange={(e) => set({ sections: e.target.checked ? [...f.sections, s.key] : f.sections.filter((k) => k !== s.key) })} />
                <Icon name={s.icon} size={20} />{s.label}
              </label>
            );
          })}
        </div>
        <div className="rpt-submit">
          <button className="mdd-btn">
            {working ? <span className="mdd-spin" /> : <Icon name="fileArrow" size={24} />}
            {working ? STATE_TEXT[state] : 'Generate Report'}<Icon name="arrow" size={18} />
          </button>
        </div>
      </fieldset>
      {error && <p className="rpt-error" role="alert">⚠ {error}</p>}
    </form>
  );
}
