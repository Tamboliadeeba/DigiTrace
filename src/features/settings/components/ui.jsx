import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export function Panel({ Icon, title, className = '', children }) {
  return (
    <section className={`dt-card st-panel ${className}`}>
      <div className="st-head"><Icon size={32} className="dt-cyan" /><h3>{title}</h3></div>
      {children}
    </section>
  );
}

export function Toggle({ label, checked, disabled, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      className={`st-toggle ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}><i /></button>
  );
}

export function Field({ label, children }) {
  return <label className="st-field"><span>{label}</span><b aria-hidden="true">:</b>{children}</label>;
}

export function Select({ value, options, onChange, disabled }) {
  return (
    <select value={value} disabled={disabled}
      onChange={(e) => onChange(options.find(([v]) => String(v) === e.target.value)[0])}>
      {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
    </select>
  );
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className="st-modal" onClose={onClose} aria-label={title}>
      <header>
        <h3>{title}</h3>
        <button type="button" className="dt-icon-btn" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </header>
      {children}
    </dialog>
  );
}
