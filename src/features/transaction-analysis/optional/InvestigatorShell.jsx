// OPTIONAL. Use only if your project has no sidebar/layout component yet.
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Bell, ChartColumn, FileText, Folder, House, LogOut, Network, Settings, ShieldAlert, UserRound, Users } from 'lucide-react';
import { ROUTES, session } from '../config';
import { NotificationsProvider, useNotifications } from '../hooks/useNotifications';
import TransactionAnalysisPage from '../TransactionAnalysisPage';
import logo from '../assets/logo.png';

const MAIN = [
  ['dashboard', 'Dashboard', House], ['cases', 'Investigation Cases', Folder], ['transactions', 'Transaction Analysis', ChartColumn],
  ['mule', 'Mule Account Detection', Users], ['network', 'Network Visualization', Network], ['risk', 'Risk Assessment', ShieldAlert],
  ['reports', 'Investigation Reports', FileText], ['alerts', 'Alerts & Notifications', Bell],
];

function Sidebar({ onNavigate }) {
  const { unread } = useNotifications();
  const item = ([key, label, Icon]) => (
    <NavLink key={key} to={ROUTES[key]} className="dt-nav" onClick={onNavigate} title={label}>
      <Icon size={24} /><span>{label}</span>
      {key === 'alerts' && unread > 0 && <em className="dt-badge inline">{unread}</em>}
    </NavLink>
  );
  return (
    <aside className="dt-sidebar">
      <div className="dt-brand">
        <img src={logo} alt="DigiTrace logo" />
        <b>Digi<span>Trace</span></b><i /><small>INVESTIGATION PORTAL</small>
      </div>
      <nav>{MAIN.map(item)}</nav>
      <hr />
      <nav>
        {[['profile', 'Investigator Profile', UserRound], ['settings', 'Settings', Settings]].map(item)}
        <button className="dt-nav" title="Logout" onClick={() => { session.clear(); window.location.assign(ROUTES.login); }}>
          <LogOut size={24} /><span>Logout</span>
        </button>
      </nav>
    </aside>
  );
}

// `page` is any component that accepts `onToggleSidebar`.
export default function InvestigatorShell({ page: Page = TransactionAnalysisPage }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const toggle = () => (window.innerWidth <= 900 ? setDrawer((v) => !v) : setCollapsed((v) => !v));
  return (
    <NotificationsProvider>
      <div className={`dt-shell ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer' : ''}`}>
        <Sidebar onNavigate={() => setDrawer(false)} />
        <button className="dt-scrim" aria-label="Close menu" onClick={() => setDrawer(false)} />
        <Page onToggleSidebar={toggle} />
      </div>
    </NotificationsProvider>
  );
}
