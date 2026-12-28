import { useEffect, useState } from 'react';
import { logout } from '../App.jsx';
import { useNotifications } from '../context/NotificationContext.jsx';
import HeaderSearch from './HeaderSearch.jsx';
import { Icon } from './ui.jsx';

const MAIN = [
  ['dashboard', 'Dashboard', 'home'],
  ['submit', 'Submit Complaint', 'filePlus'],
  ['complaints', 'My Complaints', 'folder'],
  ['evidence', 'Upload Evidence', 'upload'],
  ['notifications', 'Notifications', 'bell'],
  ['help', 'Help & Support', 'support']
];
const BOTTOM = [
  ['profile', 'User Profile', 'user'],
  ['settings', 'Settings', 'settings']
];

export function Logo() {
  return (
    <div className="logo">
      <svg viewBox="0 0 120 90" width="116" aria-hidden="true">
        <path d="M46 12h18c24 0 34 14 34 32S86 76 62 76H42l8-14h13c12 0 19-7 19-18s-7-18-19-18H46z" fill="#1769AA" />
        <path d="M28 20h46l-7 13H54v43H40V33H28z" fill="#FFFFFF" />
        <path d="M60 62V52M68 62V46M76 62V40" stroke="#27C5F5" strokeWidth="5" />
        <ellipse cx="60" cy="46" rx="52" ry="19" fill="none" stroke="#F5C84C" strokeWidth="3"
          transform="rotate(-22 60 46)" />
        <circle cx="103" cy="17" r="5" fill="#F5C84C" />
      </svg>
      <div className="wordmark">Digi<span>Trace</span></div>
    </div>
  );
}

export default function Layout({ route = 'dashboard', name, children }) {
  const { unread } = useNotifications();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const active = route || 'dashboard';
  const notif = active === 'notifications';
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    setDrawer(false);
    setMenu(false);
  }, [route]);

  const toggle = () => {
    if (window.matchMedia('(max-width: 1023px)').matches) setDrawer((v) => !v);
    else setCollapsed((v) => !v);
  };

  const item = ([key, label, icon]) => (
    <a key={key} href={`#/${key}`} className={`nav-item ${active === key ? 'active' : ''}`} title={label}
      aria-current={active === key ? 'page' : undefined}>
      <Icon name={icon} size={28} />
      <span className="nav-label">{label}</span>
      {key === 'notifications' && unread > 0 && <span className="count">{unread}</span>}
    </a>
  );

  return (
    <div className={`shell ${notif ? 'notif' : ''} ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer-open' : ''}`}>
      <aside className="sidebar">
        <Logo />
        <div className="gold-line" />
        <nav>{MAIN.map(item)}</nav>
        <div className="gold-line" />
        <nav>
          {BOTTOM.map(item)}
          <button className="nav-item" onClick={logout} title="Logout">
            <Icon name="logout" size={28} />
            <span className="nav-label">Logout</span>
          </button>
        </nav>
      </aside>
      <div className="backdrop" onClick={() => setDrawer(false)} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn" onClick={toggle} aria-label="Toggle navigation">
            <Icon name="menu" size={34} />
          </button>
          <span className="vline" />
          <h1>{notif ? 'Notifications' : 'User Dashboard'}</h1>
          {notif ? <HeaderSearch /> : (
            <>
              <div className="secure"><Icon name="shield" /> Secure Session</div>
              <span className="vline hide-sm" />
              <p className="welcome">Welcome back, <strong>{name}</strong></p>
            </>
          )}
          <a className="icon-btn bell" href="#/notifications" aria-label={`Notifications, ${unread} unread`}>
            <Icon name="bell" size={30} />
            {unread > 0 && <span className="count">{unread}</span>}
          </a>
          {notif && (
            <>
              <span className={`online ${online ? '' : 'off'}`}><i />{online ? 'Online' : 'Offline'}</span>
              <span className="who">{name}</span>
            </>
          )}
          <div className="account">
            <button className="icon-btn" onClick={() => setMenu((v) => !v)} aria-label="Account menu"
              aria-expanded={menu}>
              <span className="avatar"><Icon name="user" size={28} /></span>
              <Icon name="down" size={18} />
            </button>
            {menu && (
              <div className="dropdown">
                <a href="#/profile">User Profile</a>
                <a href="#/settings">Settings</a>
                <button onClick={logout}>Logout</button>
              </div>
            )}
          </div>
        </header>

        <main className="content">{children}</main>

        {notif ? <footer className="n-footer" /> : (
        <footer className="footer">
          <span className="rule" />
          <span className="footer-shield"><Icon name="shield" size={42} /></span>
          <p>Together for a Safer, More Transparent Financial Ecosystem.</p>
          <span className="rule" />
        </footer>
        )}
      </div>
    </div>
  );
}
