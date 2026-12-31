import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { subscribe, subscribeStatus, getStatus } from './socket';

export const useConnectionStatus = () => useSyncExternalStore(subscribeStatus, getStatus);

// Reloads from REST on matching events and after reconnecting. Polls every 10 s while offline.
export function useLiveRefresh(events, reload) {
  const ref = useRef({ events, reload });
  ref.current = { events, reload };
  const status = useConnectionStatus();
  useEffect(() => subscribe((event) => {
    if (event === 'sync' || ref.current.events.includes(event)) ref.current.reload();
  }), []);
  useEffect(() => {
    if (status === 'CONNECTED') return undefined;
    const timer = setInterval(() => ref.current.reload(), 10000);
    return () => clearInterval(timer);
  }, [status]);
}

// api = { list: () => Promise<{ notifications }>, markRead: (id) => Promise }
export function useNotifications(api) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    try { setItems((await api.list()).notifications); setError(''); } catch (e) { setError(e.message); }
  }, [api]);
  useEffect(() => { reload(); }, [reload]);
  useLiveRefresh(['notification:new', 'notification:read'], reload);
  const markRead = async (id) => {
    try { await api.markRead(id); await reload(); } catch (e) { setError(e.message); }
  };
  return { items, unread: items.filter((n) => !n.read).length, error, markRead, reload };
}
