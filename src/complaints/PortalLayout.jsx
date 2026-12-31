import { useEffect, useState } from 'react';
import Icon from '../icons.jsx';
import Logo from '../Logo.jsx';
import { Fingerprint } from '../Art.jsx';
import { authRequest, getSession, logout } from '../auth/authService.js';
import { ROUTES } from '../routes.js';
import { getNotifications, markRead } from './service.js';
import './complaints.css';

const NAV = [['Dashboard', 'home', 'dashboard'], ['Submit Complaint', 'plus', 'submit'], ['My Complaints', 'report', 'complaints'],
  ['Upload Evidence', 'upload', 'evidence'], ['Notifications', 'bell', 'notifications'], ['Help & Support', 'help', 'help']];
const ACCOUNT = [['User Profile', 'user', 'profile'], ['Settings', 'gear', 'settings']];

// onComplaint: open a complaint in place. onSearch: Enter in the header search.
export default function PortalLayout({ active, title, query, setQuery, onSearch, onComplaint, crumb = title, nav = NAV, account = ACCOUNT, portalName = 'USER PORTAL', home = 'dashboard', signOut = ROUTES.user, userLabel, linkNotes = true, placeholder = 'Search cases, accounts or transactions...', children }) {
  const [notes, setNotes] = useState([]);
  const [noteError, setNoteError] = useState('');
  const [panel, setPanel] = useState(false);
  const [side, setSide] = useState(window.innerWidth > 900);
  const [toast, setToast] = useState('');
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const poll = () => getNotifications().then((d) => { setNotes(d.notifications); setNoteError(''); }, (e) => setNoteError(e.message));
    const net = () => setOnline(navigator.onLine);
    poll();
    const timer = setInterval(poll, 10000);
    window.addEventListener('online', net); window.addEventListener('offline', net);
    return () => { clearInterval(timer); window.removeEventListener('online', net); window.removeEventListener('offline', net); };
  }, []);

  const unread = notes.filter((n) => !n.read).length;
  const openNotes = () => setPanel(true);
  const go = (key) => {
    if (ROUTES[key]) window.location.assign(ROUTES[key]);
    else if (key === 'notifications' || key === 'alerts') openNotes();
    else setToast('That page is not available yet.');
  };

  async function openNote(n) {
    setPanel(false);
    try {
      if (!n.read) {
        await markRead(n.id);
        setNotes((all) => all.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      }
      if (!linkNotes) return;
      const { complaints } = await authRequest('/complaints');
      const match = complaints.find((c) => n.message.split(/\W+/).includes(c.complaintId));
      if (!match) return;
      if (onComplaint) onComplaint(match.complaintId);
      else window.location.assign(`${ROUTES.complaints}?complaint=${encodeURIComponent(match.complaintId)}`);
    } catch (e) { setToast(e.message); }
  }

  const item = ([label, icon, key]) => (
    <button key={key} className={key === active ? 'active' : ''} onClick={() => go(key)}>
      <Icon name={icon} />{label}{(key === 'notifications' || key === 'alerts') && unread > 0 && <em>{unread}</em>}
    </button>
  );

  return (
    <div className={`portal ${side ? 'open' : ''}`}>
      <aside>
        <div className="logo"><Logo /></div>
        <small>{portalName}</small>
        <nav aria-label="Portal">{nav.map(item)}</nav>
        <hr />
        {account.map(item)}
        <button onClick={() => { logout(); window.location.assign(signOut); }}><Icon name="logout" />Logout</button>
        <Fingerprint className="print" />
      </aside>
      <div className="content">
        <header>
          <button aria-label="Toggle sidebar" aria-expanded={side} onClick={() => setSide(!side)}><Icon name="menu" /></button>
          <strong>{title}</strong>
          <input type="search" aria-label="Search" placeholder={placeholder} value={query}
            onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSearch?.()} />
          <button className="bell" aria-label={`Notifications, ${unread} unread`} onClick={() => setPanel(!panel)}><Icon name="bell" />{unread > 0 && <em>{unread}</em>}</button>
          <span>{online ? '● Online' : '○ Offline'}</span>
          <details><summary><Icon name="user" />{userLabel ?? getSession()?.name} ▾</summary>
            <button className="btn" onClick={() => go(account[0][2])}>{account[0][0]}</button></details>
          {panel && <div className="box notes">
            {noteError && <p role="alert">{noteError}</p>}
            {notes.length === 0 ? !noteError && <p>No notifications.</p> : notes.map((n) => (
              <button key={n.id} className={n.read ? '' : 'unread'} onClick={() => openNote(n)}>{n.message}</button>
            ))}
          </div>}
        </header>
        <main>
          <p className="crumbs"><Icon name="home" /><button onClick={() => go(home)}>Dashboard</button> › {crumb}</p>
          {toast && <p className="box" role="status">{toast}</p>}
          {children({ go, openNotes })}
        </main>
      </div>
    </div>
  );
}
