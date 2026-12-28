import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { notificationService } from '../services/dataServices.js';

const NotificationContext = createContext(null);
export const useNotifications = () => useContext(NotificationContext);

export function NotificationProvider({ children }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');             // fetching failed
  const [actionError, setActionError] = useState(''); // marking as read failed
  const [markingAll, setMarkingAll] = useState(false);
  const readIds = useRef(new Set()); // stops an older poll from undoing a "read"
  const inFlight = useRef(null);     // prevents overlapping GET requests
  const busy = useRef(false);        // prevents double "mark all"
  const controller = useRef(null);

  const load = useCallback(() => {
    if (inFlight.current) return inFlight.current;
    const signal = controller.current?.signal;
    inFlight.current = notificationService
      .list(signal)
      .then((data) => {
        const unique = new Map(data.notifications.map((n) => [n.id, n]));
        setItems([...unique.values()].map((n) => (readIds.current.has(n.id) ? { ...n, read: true } : n)));
        setError('');
        return true;
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
        return err.status === 401 || err.status === 403 ? 'stop' : false;
      })
      .finally(() => {
        inFlight.current = null;
        setLoading(false);
      });
    return inFlight.current;
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer;
    controller.current = new AbortController();
    inFlight.current = null;
    async function poll() {
      const result = await load();
      if (!stopped && result !== 'stop') timer = setTimeout(poll, 10000); // contract: every 10 seconds
    }
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.current.abort();
    };
  }, [load]);

  // Fetches again, after any request already running has finished.
  const refresh = useCallback(async () => {
    await inFlight.current;
    return load();
  }, [load]);

  const patch = useCallback(async (id) => {
    try {
      const result = await notificationService.markRead(id);
      if (result.read) readIds.current.add(result.id);
      setItems((list) => list.map((n) => (n.id === result.id ? { ...n, read: result.read } : n)));
    } catch (err) {
      if (err.status === 404) setItems((list) => list.filter((n) => n.id !== id));
      throw err;
    }
  }, []);

  const markRead = useCallback(async (id) => {
    setActionError('');
    try {
      await patch(id);
    } catch (err) {
      setActionError(err.message);
    }
  }, [patch]);

  // No bulk endpoint exists, so each unread record gets its own PATCH.
  const markAllRead = useCallback(async () => {
    if (busy.current) return null;
    busy.current = true;
    setMarkingAll(true);
    setActionError('');
    const unreadIds = items.filter((n) => !n.read).map((n) => n.id);
    const results = await Promise.allSettled(unreadIds.map(patch));
    await refresh();
    busy.current = false;
    setMarkingAll(false);
    const failed = results.filter((r) => r.status === 'rejected');
    return { total: unreadIds.length, failed: failed.length, reason: failed[0]?.reason.message };
  }, [items, patch, refresh]);

  const unread = items.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{ items, unread, loading, error, actionError, markingAll, markRead, markAllRead, refresh }}>
      {children}
    </NotificationContext.Provider>
  );
}
