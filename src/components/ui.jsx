import { useCallback, useEffect, useState } from 'react';

const PATHS = {
  home: 'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5',
  filePlus: 'M14 3H5v18h14V8zM14 3v5h5M12 11v6M9 14h6',
  file: 'M14 3H5v18h14V8zM14 3v5h5M8 13h8M8 17h8',
  folder: 'M3 6h6l2 3h10v11H3z',
  upload: 'M7 18a5 5 0 01-.5-9.9A6 6 0 0118 9a4.5 4.5 0 01-.5 9M12 21v-9M8.5 15.5L12 12l3.5 3.5',
  bell: 'M6 17V10a6 6 0 0112 0v7l2 2H4zM10 22h4',
  support: 'M4 14v-2a8 8 0 0116 0v2M4 13h3v6H4zM17 13h3v6h-3zM18 19c0 2-3 2.5-5 2.5',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.5-6 8-6s8 2 8 6',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM10 3h4l.5 2.5 2 1.2 2.4-.9 2 3.4-1.9 1.7v2.2l1.9 1.7-2 3.4-2.4-.9-2 1.2L14 21h-4l-.5-2.5-2-1.2-2.4.9-2-3.4L5 13.1v-2.2L3.1 9.2l2-3.4 2.4.9 2-1.2z',
  logout: 'M10 4H4v16h6M15 8l4 4-4 4M19 12H9',
  menu: 'M4 6h16M4 12h16M4 18h16',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9.5C7.500 20 4 17 4 12V6zM8.5 12l2.5 2.5 4.500-5',
  chart: 'M4 21h17M6 17v-5M11 17V4M16 17V9',
  check: 'M12 21a9 9 0 100-18 9 9 0 000 18zM8 12l3 3 5-6',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l4 2',
  chevron: 'M9 5l7 7-7 7',
  down: 'M6 9l6 6 6-6',
  arrow: 'M4 12h15M13 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5',
  mail: 'M3 6h18v13H3zM3 7l9 7 9-7',
  bolt: 'M13 2L5 13h6l-1 9 9-12h-6z',
  close: 'M6 6l12 12M18 6L6 18',
  users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 4a3.5 3.5 0 010 7M18 15c2.500.5 4 2.500 4 6',
  network: 'M12 12L6 6M12 12l6-6M12 12l-6 6M12 12l6 6M5 7a2 2 0 100-4 2 2 0 000 4zM19 7a2 2 0 100-4 2 2 0 000 4zM5 21a2 2 0 100-4 2 2 0 000 4zM19 21a2 2 0 100-4 2 2 0 000 4zM12 14a2 2 0 100-4 2 2 0 000 4z',
  pie: 'M12 3a9 9 0 109 9h-9zM15 3.5A9 9 0 0120.5 9H15z',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2',
  warning: 'M12 3L2 20h20zM12 9v5M12 17v.5'
};

export function Icon({ name, size = 22 }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

// Loads data, with loading / error states and request cancellation.
export function useApi(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    loader(controller.signal)
      .then((data) => setState({ data, error: '', loading: false }))
      .catch((err) => {
        if (err.name !== 'AbortError') setState({ data: null, error: err.message, loading: false });
      });
    return () => controller.abort();
  }, [...deps, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    setTick((t) => t + 1);
  }, []);
  return { ...state, reload };
}

export const inr = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);

const STATUS = {
  SUBMITTED: ['Submitted', 'submitted'],
  UNDER_REVIEW: ['Under Review', 'review'],
  RESOLVED: ['Resolved', 'resolved'],
  REJECTED: ['Rejected', 'rejected']
};

export function StatusBadge({ status }) {
  const [label, tone] = STATUS[status] || [status, 'submitted'];
  return <span className={`badge ${tone}`}>{label}</span>;
}

export const statusTone = (status) => STATUS[status]?.[1] || 'submitted';

export const Skeleton = ({ rows = 3 }) => (
  <div className="skeletons" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" />)}
  </div>
);

export const ErrorBox = ({ message, onRetry }) => (
  <div className="message error" role="alert">
    <span>{message}</span>
    {onRetry && <button className="btn secondary small" onClick={onRetry}>Retry</button>}
  </div>
);

export function Card({ icon, title, link, to, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      <header className="card-head">
        <Icon name={icon} size={28} />
        <h2>{title}</h2>
        {to && <a href={to}>{link} <Icon name="arrow" size={16} /></a>}
      </header>
      {children}
    </section>
  );
}

export function ComplaintRows({ complaints }) {
  return (
    <ul className="rows">
      {complaints.map((c) => (
        <li key={c.complaintId}>
          <a className="row" href={`#/complaints/${encodeURIComponent(c.complaintId)}`}>
            <span className={`dot ${statusTone(c.status)}`} />
            <span className="row-main">
              <strong>{c.complaintId}</strong>
              <small>{c.title} · {inr(c.amount)}</small>
            </span>
            <StatusBadge status={c.status} />
            <Icon name="chevron" size={18} />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function NotificationRows({ items, onRead }) {
  return (
    <ul className="rows">
      {items.map((n) => (
        <li key={n.id}>
          <button className={`row note ${n.read ? 'read' : 'unread'}`} onClick={() => !n.read && onRead(n.id)}
            title={n.read ? 'Read' : 'Mark as read'}>
            <span className={`dot ${n.read ? 'resolved' : 'submitted'}`} />
            <span className="row-main">{n.message}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
