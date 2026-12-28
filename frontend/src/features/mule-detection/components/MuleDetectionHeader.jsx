import React, { useEffect, useState } from 'react';
import Icon from './Icon';

export default function MuleDetectionHeader({ session, notifications, search, onSearch, onToggleSidebar, onNavigate, onLogout, routes, notify }) {
  const [open, setOpen] = useState(null);
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const set = () => setOnline(navigator.onLine);
    const esc = (e) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('online', set); window.addEventListener('offline', set);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('online', set); window.removeEventListener('offline', set);
      window.removeEventListener('keydown', esc);
    };
  }, []);
  const toggle = (name) => setOpen((o) => (o === name ? null : name));

  return (
    <header className="mdd-header">
      <button className="mdd-icon-btn" onClick={onToggleSidebar} aria-label="Toggle sidebar"><Icon name="menu" size={30} /></button>
      <h2>Mule Account Detection</h2>
      <label className="mdd-search">
        <Icon name="search" size={20} />
        <input value={search} onChange={(e) => onSearch(e.target.value)}
          placeholder="Search cases, accounts or transactions..." aria-label="Search accounts or transactions" />
      </label>
      <div className="mdd-header-right">
        <div className="mdd-pop-wrap">
          <button className="mdd-icon-btn" onClick={() => toggle('bell')} aria-label={`Notifications, ${notifications.unread} unread`}>
            <Icon name="bell" size={28} />
            {notifications.unread > 0 && <span className="mdd-badge">{notifications.unread}</span>}
          </button>
          {open === 'bell' && (
            <div className="mdd-pop">
              {!notifications.items && <p>Notifications unavailable</p>}
              {notifications.items?.length === 0 && <p>No notifications</p>}
              {notifications.items?.map((n) => (
                <button key={n.id} className={n.read ? '' : 'unread'}
                  onClick={() => !n.read && notifications.read(n.id).catch((e) => notify('error', e.message))}>
                  {n.message}<small>{n.read ? 'Read' : 'Mark as read'}</small>
                </button>
              ))}
            </div>
          )}
        </div>
        <span className={`mdd-online ${online ? '' : 'off'}`}><i />{online ? 'Online' : 'Offline'}</span>
        <span className="mdd-inv-id">{session.investigatorId || 'ID unavailable'}</span>
        <div className="mdd-pop-wrap">
          <button className="mdd-user" onClick={() => toggle('user')} aria-label="User menu">
            <span className="mdd-avatar"><Icon name="user" size={24} /></span><Icon name="chevron" size={18} />
          </button>
          {open === 'user' && (
            <div className="mdd-pop mdd-pop-small">
              {session.name && <p>{session.name}</p>}
              <button onClick={() => onNavigate(routes.profile)}>Investigator Profile</button>
              <button onClick={() => onNavigate(routes.settings)}>Settings</button>
              <button onClick={onLogout}>Logout</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
