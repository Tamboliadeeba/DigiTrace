import { Icon } from './ui.jsx';

// Rough continent outlines, filled with dots.
export const LAND = [
  'M20 25l60-12 55 10-12 30-30 8-8 28-22-14-30-8z', 'M110 90l30 8 8 22-20 40-14-32z',
  'M215 25l45-8 20 18-30 22-35-8z', 'M222 62l45-2 20 28-22 55-24-30-22-28z',
  'M285 20l90-10 70 20-25 35-40 5-15 28-30-28-45-5z', 'M400 105l45-5 15 28-48 8z'
];

export function HeroBanner({ unread, busy, onMarkAll }) {
  return (
    <section className="n-hero">
      <svg className="n-map" viewBox="0 0 470 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.4" fill="#1769AA" />
          </pattern>
        </defs>
        {LAND.map((d) => <path key={d} d={d} fill="url(#dots)" />)}
        <path d="M70 50Q160 0 240 45T410 55M130 115Q250 160 420 115" fill="none" stroke="#27C5F5" opacity=".35" />
        {[[70, 50], [240, 45], [410, 55], [130, 115]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3" fill="#27C5F5" />
        ))}
      </svg>
      <span className="n-hero-bell"><Icon name="bell" size={76} /></span>
      <span className="n-gold" />
      <div className="n-hero-text">
        <h2>Notifications</h2>
        <p>Stay updated on your complaints, evidence submissions and investigation progress.</p>
      </div>
      <button className="btn primary" onClick={onMarkAll} disabled={busy || unread === 0}>
        <Icon name="check" size={20} /> {busy ? 'Marking…' : 'Mark All as Read'}
      </button>
      <span className="n-deco"><Icon name="bell" size={46} /></span>
    </section>
  );
}

export function Statistics({ total, unread, loading }) {
  const cards = [
    ['bell', 'Total Notifications', total],
    ['mail', 'Unread', unread],
    ['check', 'Read', total - unread]
  ];
  return (
    <div className="n-stats">
      {cards.map(([icon, label, value]) => (
        <section className="n-stat" key={label}>
          <Icon name={icon} size={58} />
          <div>
            <strong>{loading ? '–' : String(value).padStart(2, '0')}</strong>
            <span>{label}</span>
          </div>
          {/* decoration only, not a data chart */}
          <svg viewBox="0 0 160 70" aria-hidden="true">
            <path d="M2 68L30 52l18 4 24-20 22 3 24-18 14 6 24-25" fill="none" stroke="#27C5F5" strokeWidth="2.5" />
          </svg>
        </section>
      ))}
    </div>
  );
}

const TABS = [['all', 'All Notifications'], ['unread', 'Unread'], ['read', 'Read']];

export function Filters({ filter, onFilter, query, onQuery }) {
  return (
    <div className="n-filters">
      <div className="n-tabs" role="group" aria-label="Filter notifications">
        {TABS.map(([key, label]) => (
          <button key={key} className={filter === key ? 'active' : ''} aria-pressed={filter === key}
            onClick={() => onFilter(key)}>{label}</button>
        ))}
      </div>
      <span className="n-sep" />
      <div className="n-search">
        <Icon name="search" />
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search notifications..."
          aria-label="Search notifications" />
        {query && <button onClick={() => onQuery('')} aria-label="Clear search"><Icon name="close" size={18} /></button>}
      </div>
    </div>
  );
}

// Icon choice only; it never changes or adds to the message.
function iconFor(message) {
  if (/evidence|upload|document/i.test(message)) return 'shield';
  if (/investigat/i.test(message)) return 'search';
  if (/complaint|review|resolved|rejected|submitted|CMP\d+/i.test(message)) return 'file';
  return 'bell';
}

export function NotificationItem({ item, onRead }) {
  return (
    <li>
      <span className={`n-node ${item.read ? 'is-read' : ''}`} />
      <button className={`n-row ${item.read ? 'is-read' : 'is-unread'}`} onClick={() => !item.read && onRead(item.id)}
        title={item.read ? 'Read' : 'Mark as read'}>
        <span className="n-icon"><Icon name={iconFor(item.message)} size={30} /></span>
        <span className="n-message">{item.message}</span>
        <span className="n-status">
          {item.read && <Icon name="check" size={18} />}{item.read ? 'Read' : 'Unread'}
        </span>
        <Icon name="chevron" />
      </button>
    </li>
  );
}
