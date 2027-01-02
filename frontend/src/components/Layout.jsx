import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Activity, ShieldAlert, Bell, ChevronDown, CloudUpload, FilePlus2, FileText, Folder, Headphones, Home, List, LogOut, Menu, Search, Settings, User } from 'lucide-react';
import { api } from '../api/index.js';
import { USE_MOCK } from '../api/client.js';
import { getSession, clearSession } from '../session.js';
import { setDatePrefs } from '../format.js';
import logo from '../assets/logo.png';

const NAV = {
  user: [['dashboard', 'Dashboard', Home], ['submit', 'Submit Complaint', FilePlus2], ['complaints', 'My Complaints', List], ['evidence', 'Upload Evidence', CloudUpload], ['notifications', 'Notifications', Bell], ['help', 'Help & Support', Headphones]],
  investigator: [['dashboard', 'Dashboard', Home], ['upload', 'Upload & Score', CloudUpload], ['cases', 'Cases', Folder], ['reports', 'Report', FileText], ['alerts', 'Alerts', ShieldAlert]],
};
// Opened from the investigator's name in the top bar, not from the sidebar.
const MENU = [['rules', 'Fraud Rules'], ['model', 'Model Monitoring'], ['profile', 'Profile'], ['settings', 'Settings']];
const TITLES = { dashboard: null, submit: 'Submit a Complaint', complaints: null, profile: null, notifications: 'Notifications' };

const Notes = createContext(null);
export const useNotes = () => useContext(Notes);

export default function Layout({ role }) {
  const session = getSession();
  const navigate = useNavigate();
  const { pathname, search: address } = useLocation();
  const section = pathname.split('/')[2];
  const [open, setOpen] = useState(() => window.innerWidth > 1000);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(role === 'user');
  useEffect(() => {
    if (role === 'user') { setDatePrefs(); setReady(true); return; }
    api.settings().then(setDatePrefs, () => setDatePrefs()).finally(() => setReady(true));
  }, [role]);
  const [online, setOnline] = useState(navigator.onLine);

  const load = useCallback(() => api.notifications().then((d) => setItems(d.notifications), () => {}), []);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  useEffect(() => { setMenu(false); load(); if (window.innerWidth <= 1000) setOpen(false); }, [section, load]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  // Keeps the search box in step with the address, for example after "Clear filters".
  useEffect(() => { setQuery(new URLSearchParams(address).get('q') || ''); }, [address]);

  const unread = items.filter((n) => !n.read).length;
  const markRead = async (ids) => { await Promise.all(ids.map((i) => api.markRead(i))); await load(); };
  const logout = () => { clearSession(); navigate('/'); };
  const bottom = role === 'user' ? [['profile', 'User Profile', User]] : [];
  const menuLinks = role === 'user' ? [['profile', 'Profile']] : MENU;
  const all = [...NAV[role], ...bottom, ...(role === 'user' ? [] : MENU)];
  const current = all.find(([k]) => k === section)?.[1] || '';
  const title = section === 'dashboard' ? `${role === 'user' ? 'User' : 'Investigator'} Dashboard`
    : section === 'profile' && role === 'user' ? 'My Profile' : TITLES[section] || current;
  const notesPath = `/${role}/notifications`;

  const item = ([key, text, Icon]) => (
    <NavLink key={key} to={`/${role}/${key}`} className="side-item" title={text}>
      <Icon size={20} /><span>{text}</span>
      {key === 'notifications' && unread > 0 && <b className="count">{unread}</b>}
    </NavLink>
  );
  const search = (e) => {
    e.preventDefault();
    const target = role === 'user' ? 'complaints' : 'cases';
    navigate(`/${role}/${target}?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <Notes.Provider value={{ items, unread, markRead }}>
      <div className={`shell ${open ? 'open' : ''}`}>
        <aside className="sidebar">
          <Link to={`/${role}/dashboard`} className="brand">
            <img src={logo} alt="" /><span>Digi<b>Trace</b></span>
            <small>{role === 'investigator' ? 'INVESTIGATION' : 'USER'} PORTAL</small>
          </Link>
          <nav>{NAV[role].map(item)}</nav>
          {role === 'user' && <>
            <hr />
            <nav>{bottom.map(item)}<button className="side-item" onClick={logout}><LogOut size={20} /><span>Logout</span></button></nav>
          </>}
        </aside>
        <button className="scrim" aria-label="Close menu" onClick={() => setOpen(false)} />
        <div className="main">
          <header className="topbar">
            <button className="icon-btn" aria-label="Toggle menu" onClick={() => setOpen(!open)}><Menu /></button>
            <h1>{title}</h1>
            <form className="search" role="search" onSubmit={search}>
              <Search size={16} />
              <input aria-label="Search" placeholder={role === 'user' ? 'Search your complaints…' : 'Search cases or accounts…'} value={query} onChange={(e) => setQuery(e.target.value)} />
            </form>
            {USE_MOCK && <span className="pill" title="Set VITE_USE_MOCK=false to use your backend">Sample data</span>}
            <Link to={notesPath} className="icon-btn bell" aria-label={`${unread} unread notifications`}><Bell />{unread > 0 && <b className="count">{unread}</b>}</Link>
            <span className={`online ${online ? '' : 'off'}`}><Activity size={14} />{online ? 'Online' : 'Offline'}</span>
            <div className="account">
              <button className="icon-btn who" onClick={() => setMenu(!menu)} aria-expanded={menu}>
                <span className="avatar"><User size={18} /></span><em>{role === 'investigator' ? session.investigatorId : session.name}</em><ChevronDown size={14} />
              </button>
              {menu && <div className="dropdown">{menuLinks.map(([key, text]) => <Link key={key} to={`/${role}/${key}`} onClick={() => setMenu(false)}>{text}</Link>)}<button onClick={logout}>Logout</button></div>}
            </div>
          </header>
          <main className="content">
            {section !== 'dashboard' && <p className="crumbs"><Link to={`/${role}/dashboard`}><Home size={14} />Dashboard</Link> › <span>{current}</span></p>}
            {ready && <Outlet />}
          </main>
          <footer className="foot"><strong>Digi<b>Trace</b></strong><span>{role === 'user' ? 'Together for a safer, more transparent financial ecosystem.' : 'Uncover. Investigate. Prevent.'}</span></footer>
        </div>
      </div>
    </Notes.Provider>
  );
}
