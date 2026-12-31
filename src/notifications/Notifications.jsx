import { useCallback, useEffect, useState } from 'react';
import { useLiveRefresh } from '../realtime/hooks';

const EVENTS = ['notification:new', 'notification:read'];
const box = { background: '#0B2345', border: '1px solid #1769AA', borderRadius: 8, padding: 12, marginTop: 8 };
const ctl = { background: '#071B38', color: '#FFFFFF', border: '1px solid #1769AA', borderRadius: 6, padding: '6px 10px', marginRight: 8 };
const color = (p) => (p === 'HIGH' || p === 'CRITICAL' ? '#F5C84C' : '#A9D8FF');

function useLoad(fn, deps) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    try { setData(await fn()); setError(''); } catch (e) { setError(e.message); }
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  useLiveRefresh(EVENTS, reload);
  return { data, error, reload, setError };
}

export function NotificationBell({ api, onViewAll }) {
  const [openList, setOpen] = useState(false);
  const { data, error } = useLoad(async () => {
    const [u, l] = await Promise.all([api.unread(), api.list({ limit: 5 })]);
    return { count: u.count, items: l.notifications };
  }, [api]);
  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button style={ctl} aria-label={`Notifications, ${data?.count ?? 0} unread`} onClick={() => setOpen(!openList)}>🔔 {data?.count || ''}</button>
      {openList && (
        <div style={{ ...box, position: 'absolute', right: 0, width: 'min(300px, 80vw)', zIndex: 20, color: '#FFFFFF' }}>
          {error && <p>{error}</p>}
          {data?.items.length === 0 && <p>No notifications.</p>}
          {data?.items.map((n) => (
            <p key={n.id}><strong style={{ color: color(n.priority) }}>{n.priority}</strong> {n.message}<br /><small>{new Date(n.createdAt).toLocaleString()}</small></p>
          ))}
          <button style={ctl} onClick={() => { setOpen(false); onViewAll(); }}>View all</button>
        </div>
      )}
    </div>
  );
}

export default function NotificationCenter({ api, onOpen }) {
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const { data, error, reload, setError } = useLoad(() => api.list({ filter, page }), [api, filter, page]);
  const [prefs, setPrefs] = useState(null);
  useEffect(() => { api.preferences().then((r) => setPrefs(r.preferences)).catch((e) => setError(e.message)); }, [api, setError]);
  const act = async (fn) => {
    setBusy(true);
    try { await fn(); await reload(); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  return (
    <div style={{ background: '#071B38', color: '#FFFFFF', padding: 16 }}>
      <h2>Notifications</h2>
      {[['all', 'All'], ['unread', 'Unread'], ['read', 'Read'], ['high', 'High priority'], ['critical', 'Critical']].map(([k, label]) => (
        <button key={k} style={{ ...ctl, background: filter === k ? '#1769AA' : '#071B38' }} onClick={() => { setFilter(k); setPage(1); }}>{label}</button>
      ))}
      <button style={ctl} disabled={busy} onClick={() => act(api.readAll)}>Mark all as read</button>
      {error && <p role="alert" style={{ color: '#F5C84C' }}>{error}</p>}
      {!data && !error && <p>Loading…</p>}
      {data?.notifications.length === 0 && <p>No notifications here.</p>}
      {data?.notifications.map((n) => (
        <div key={n.id} style={{ ...box, borderLeft: `4px solid ${n.read ? '#1769AA' : '#27C5F5'}` }}>
          <strong>{n.title}</strong> <span style={{ color: color(n.priority) }}>{n.priority}</span>
          <p>{n.message}</p>
          <small>{n.category} · {n.resourceType} {n.resourceId} · {new Date(n.createdAt).toLocaleString()} · {n.read ? 'Read' : 'Unread'}</small>
          <div>
            <button style={ctl} disabled={busy} onClick={() => act(() => api.setRead(n.id, !n.read))}>Mark {n.read ? 'unread' : 'read'}</button>
            {n.resourceId && <button style={ctl} onClick={() => { if (!n.read) act(() => api.setRead(n.id, true)); onOpen(n); }}>View details</button>}
          </div>
        </div>
      ))}
      {data && data.total > data.limit && (
        <p>
          <button style={ctl} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <button style={ctl} disabled={page * data.limit >= data.total} onClick={() => setPage(page + 1)}>Next</button>
        </p>
      )}
      {prefs && (
        <div style={box}>
          <h3>Preferences</h3>
          <p>Critical alerts and system failures are always delivered.</p>
          {Object.entries(prefs).map(([c, on]) => (
            <label key={c} style={{ display: 'block' }}>
              <input type="checkbox" checked={on} disabled={busy} onChange={() => act(async () => { await api.savePreference(c, !on); setPrefs({ ...prefs, [c]: !on }); })} /> {c.replaceAll('_', ' ')}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
