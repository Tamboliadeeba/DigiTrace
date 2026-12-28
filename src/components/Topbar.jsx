import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Search, Bell, User } from './Icons.jsx';
import { getName, clearSession, LOGIN_PATH } from '../auth/auth.js';

export default function Topbar({ title = 'Submit a Complaint', onMenu, notifications }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(''); // '', 'bell' or 'profile'
  const [online, setOnline] = useState(navigator.onLine);
  const { items, loading, error, read, unread } = notifications;

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const toggle = (name) => setOpen(open === name ? '' : name);

  return (
    <header className="topbar">
      <button type="button" className="icon-btn" onClick={onMenu} aria-label="Toggle sidebar"><Menu size={28} /></button>
      <h2>{title}</h2>
      {/* The API contract has no search endpoint yet */}
      <label className="search" title="Search is not available yet">
        <Search size={18} />
        <input type="search" disabled placeholder="Search cases, accounts or transactions..." />
      </label>

      <div className="drop">
        <button type="button" className="icon-btn" onClick={() => toggle('bell')} aria-label={`Notifications, ${unread} unread`}>
          <Bell />{unread > 0 && <b className="badge dot">{unread}</b>}
        </button>
        {open === 'bell' && (
          <div className="menu">
            {loading && <p>Loading…</p>}
            {error && <p className="gold">{error}</p>}
            {!loading && !error && items.length === 0 && <p>No notifications</p>}
            {items.map((n) => (
              <button type="button" key={n.id} className={n.read ? 'read' : ''} onClick={() => !n.read && read(n.id)}>
                {n.message}
              </button>
            ))}
          </div>
        )}
      </div>

      <span className="status"><i className={online ? '' : 'off'} />{online ? 'Online' : 'Offline'}</span>

      {getName() && <span className="who">{getName()}</span>}

      <div className="drop">
        <button type="button" className="icon-btn avatar" onClick={() => toggle('profile')} aria-label="Profile menu">
          <User />
        </button>
        {open === 'profile' && (
          <div className="menu">
            {getName() && <p>{getName()}</p>}
            <button type="button" onClick={() => navigate('/user/profile')}>User Profile</button>
            <button type="button" onClick={() => { clearSession(); navigate(LOGIN_PATH.user); }}>Logout</button>
          </div>
        )}
      </div>
    </header>
  );
}
