import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronDown, Menu, Search, UserRound } from 'lucide-react';
import { ROUTES, session } from '../config';
import { useNotifications } from '../hooks/useNotifications';

export default function TransactionAnalysisHeader({ title = 'Transaction Analysis', query, onSearch, onSubmitSearch, onToggleSidebar }) {
  const { items, unread, error, markRead } = useNotifications();
  const [open, setOpen] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  const user = session.getUser();
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const toggle = (name) => setOpen((o) => (o === name ? null : name));
  const logout = () => { session.clear(); window.location.assign(ROUTES.login); };

  return (
    <header className="dt-header" onKeyDown={(e) => e.key === 'Escape' && setOpen(null)}>
      <button className="dt-icon-btn" aria-label="Toggle sidebar" onClick={onToggleSidebar}><Menu size={28} /></button>
      <h2 className="dt-header-title">{title}</h2>
      <label className="dt-input dt-search">
        <Search size={18} />
        <input value={query} onChange={(e) => onSearch(e.target.value)} aria-label="Search"
          onKeyDown={(e) => e.key === 'Enter' && onSubmitSearch?.(query)}
          placeholder="Search cases, accounts or transactions..." />
      </label>

      <div className="dt-header-right">
        <div className="dt-pop-wrap">
          <button className="dt-icon-btn" aria-label={`Notifications, ${unread} unread`} onClick={() => toggle('bell')}>
            <Bell size={24} />
            {unread > 0 && <span className="dt-badge">{unread > 99 ? '99+' : unread}</span>}
          </button>
          {open === 'bell' && (
            <div className="dt-pop">
              {error && <p className="dt-warn">{error}</p>}
              {!items?.length && !error && <p className="dt-muted">{items ? 'No notifications.' : 'Loading…'}</p>}
              {items?.map((n) => (
                <div key={n.id} className="dt-note">
                  <span className={n.read ? 'dt-muted' : ''}>{n.message}</span>
                  {!n.read && <button className="dt-link" onClick={() => markRead(n.id)}>Mark read</button>}
                </div>
              ))}
            </div>
          )}
        </div>
        <span className="dt-online"><i className={online ? 'on' : ''} />{online ? 'Online' : 'Offline'}</span>
        <span className="dt-inv-id">{user.investigatorId || user.name || '—'}</span>
        <div className="dt-pop-wrap">
          <button className="dt-icon-btn" aria-label="User menu" onClick={() => toggle('user')}>
            <span className="dt-avatar"><UserRound size={20} /></span><ChevronDown size={16} />
          </button>
          {open === 'user' && (
            <div className="dt-pop dt-pop-small">
              {user.name && <strong>{user.name}</strong>}
              <Link to={ROUTES.profile}>Investigator Profile</Link>
              <Link to={ROUTES.settings}>Settings</Link>
              <button className="dt-link" onClick={logout}>Logout</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
