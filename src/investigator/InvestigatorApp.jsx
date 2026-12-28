import { useEffect, useState } from 'react';
import { logout } from '../App.jsx';
import { NotificationProvider, useNotifications } from '../context/NotificationContext.jsx';
import { Logo } from '../components/Layout.jsx';
import { Card, Icon } from '../components/ui.jsx';
import NotificationsPage from '../pages/NotificationsPage.jsx';
import InvestigatorOverview from './Dashboard.jsx';
import './investigator.css';

const MAIN = [
  ['dashboard', 'Dashboard', 'home'],
  ['cases', 'Investigation Cases', 'folder'],
  ['transactions', 'Transaction Analysis', 'chart'],
  ['mules', 'Mule Account Detection', 'users'],
  ['network', 'Network Visualization', 'network'],
  ['risk', 'Risk Assessment', 'shield'],
  ['reports', 'Investigation Reports', 'file'],
  ['alerts', 'Alerts & Notifications', 'bell']
];
const BOTTOM = [['profile', 'Investigator Profile', 'user'], ['settings', 'Settings', 'settings']];

function Shell({ section, session, children }) {
  const { unread } = useNotifications();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const [searched, setSearched] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => { setDrawer(false); setMenu(false); }, [section]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const toggle = () => {
    if (window.matchMedia('(max-width: 1023px)').matches) setDrawer((v) => !v);
    else setCollapsed((v) => !v);
  };

  const item = ([key, label, icon]) => (
    <a key={key} href={`#/investigator/${key}`} title={label}
      className={`nav-item ${section === key ? 'active' : ''}`}>
      <Icon name={icon} size={26} />
      <span className="nav-label">{label}</span>
      {key === 'alerts' && unread > 0 && <span className="count">{unread}</span>}
    </a>
  );

  return (
    <div className={`shell inv ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer-open' : ''}`}>
      <aside className="sidebar">
        <Logo />
        <div className="portal">INVESTIGATION PORTAL</div>
        <nav>{MAIN.map(item)}</nav>
        <div className="gold-line" />
        <nav>
          {BOTTOM.map(item)}
          <button className="nav-item" onClick={logout} title="Logout">
            <Icon name="logout" size={26} /><span className="nav-label">Logout</span>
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
          <h1>Investigator Dashboard</h1>
          <form className="inv-search" onSubmit={(e) => { e.preventDefault(); setSearched(true); }}>
            <Icon name="search" />
            <input placeholder="Search cases, accounts or transactions..." aria-label="Search"
              onChange={() => setSearched(false)} />
            {searched && <p role="status">Search is not available yet: the API has no search endpoint.</p>}
          </form>
          <a className="icon-btn bell" href="#/investigator/alerts" aria-label={`Alerts, ${unread} unread`}>
            <Icon name="bell" size={30} />
            {unread > 0 && <span className="count">{unread}</span>}
          </a>
          <span className={`inv-online ${online ? '' : 'off'}`}><i />{online ? 'Online' : 'Offline'}</span>
          <span className="inv-id">{session.investigatorId || session.name}</span>
          <div className="account">
            <button className="icon-btn" onClick={() => setMenu((v) => !v)} aria-label="Account menu">
              <span className="avatar"><Icon name="user" size={24} /></span><Icon name="down" size={16} />
            </button>
            {menu && (
              <div className="dropdown">
                <a href="#/investigator/profile">Investigator Profile</a>
                <button onClick={logout}>Logout</button>
              </div>
            )}
          </div>
        </header>
        <main className="content">{children}</main>
        <footer className="inv-footer">
          <strong>Digi<span>Trace</span></strong>
          <i />
          <span>Uncover. Investigate. Prevent.</span>
        </footer>
      </div>
    </div>
  );
}

export default function InvestigatorApp({ route, session }) {
  // Routes look like /investigator/<section>
  const [, root, part] = route.split('/');
  const section = (root === 'investigator' && part) || 'dashboard';
  const label = [...MAIN, ...BOTTOM].find(([key]) => key === section);

  let page = <InvestigatorOverview />;
  if (section === 'alerts') page = <NotificationsPage />;
  else if (section !== 'dashboard') {
    page = (
      <Card icon={label?.[2] || 'file'} title={label?.[1] || 'Page not found'} className="page">
        <p>This page has not been built yet.</p>
      </Card>
    );
  }

  return (
    <NotificationProvider key={session.token}>
      <Shell section={section} session={session}>{page}</Shell>
    </NotificationProvider>
  );
}
