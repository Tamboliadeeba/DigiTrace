import { useEffect, useRef } from 'react';
import { Fingerprint, X } from 'lucide-react';
import { label } from '../format.js';

export function Banner({ icon: Icon, title, accent, text, children }) {
  return (
    <section className="banner">
      <Icon className="banner-icon" size={44} />
      <div><h2>{title} <b>{accent}</b></h2><p>{text}</p></div>
      <div className="banner-side">{children}</div>
      <span className="crest" aria-hidden="true"><Fingerprint size={38} /></span>
    </section>
  );
}

export function Stats({ items }) {
  return (
    <div className="stats" style={{ '--n': items.length }}>
      {/* tone: true for gold, or a colour name such as 'violet' */}
      {items.map(([Icon, value, text, tone]) => (
        <article key={text} className={`stat ${tone === true ? 'gold' : tone ? `tone ${tone}` : ''}`}>
          <Icon size={34} />
          <div><strong>{value ?? '—'}</strong><span>{text}</span></div>
          <svg viewBox="0 0 80 30" aria-hidden="true"><path d="M2 26l12-7 10 3 12-10 11 4 13-9 8 3 10-8" /></svg>
        </article>
      ))}
    </div>
  );
}

export function Card({ title, icon: Icon, action, className = '', children }) {
  return (
    <section className={`card ${className}`}>
      {title && <header><h3>{Icon && <Icon size={18} />}{title}</h3>{action}</header>}
      {children}
    </section>
  );
}

const TONE = { RESOLVED: 'green', CLOSED: 'green', Read: 'green', Uploaded: 'green', SUBMITTED: 'gold', REJECTED: 'red', HIGH: 'gold', MEDIUM: 'blue', LOW: 'pale', INFO: 'blue', OPEN: 'blue', NOT_SCORED: 'muted' };
export const Badge = ({ value, text }) => <span className={`badge ${TONE[value] || 'blue'}`}>{text || (value === value?.toUpperCase() ? label(value) : value)}</span>;
export const Score = ({ value, level }) => (value == null ? '—' : <span className={`badge ${TONE[level || (value >= 70 ? 'HIGH' : value >= 40 ? 'MEDIUM' : 'LOW')]}`}>{value}/100</span>);

export function Table({ head, rows, empty = 'Nothing to show yet.', onRow, selected }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(([key, ...cells]) => (
            <tr key={key} className={selected === key ? 'selected' : ''} onClick={onRow && (() => onRow(key))}>
              {cells.map((c, i) => <td key={i}>{c}</td>)}
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={head.length} className="empty">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export const Field = ({ label: text, children, wide }) => <label className={`field ${wide ? 'wide' : ''}`}><span>{text}</span>{children}</label>;
export const Select = ({ value, onChange, options, ...rest }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
    {options.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{t}</option>; })}
  </select>
);
export const Details = ({ items }) => <dl className="details">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ?? '—'}</dd></div>)}</dl>;
export const Msg = ({ error, ok }) => (error ? <p className="msg error" role="alert">{error}</p> : ok ? <p className="msg ok" role="status">{ok}</p> : null);

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    // Escape goes through onClose, so that a form can ask before it is discarded.
    <dialog ref={ref} className="modal" onClose={onClose} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } }}>
      <header><h3>{title}</h3><button className="icon-btn" aria-label="Close" onClick={onClose}><X size={18} /></button></header>
      {children}
    </dialog>
  );
}
