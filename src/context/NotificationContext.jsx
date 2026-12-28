import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { notificationService } from '../services/dataServices.js';

const NotificationContext = createContext(null);
export const useNotifications = () => useContext(NotificationContext);

export function NotificationProvider({ children }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const readIds = useRef(new Set()); // stops an older poll from undoing a "read"

  useEffect(() => {
    let stopped = false;
    let timer;
    const controller = new AbortController();

    async function poll() {
      try {
        const data = await notificationService.list(controller.signal);
        if (stopped) return;
        const unique = new Map(data.notifications.map((n) => [n.id, n]));
        setItems([...unique.values()].map((n) => (readIds.current.has(n.id) ? { ...n, read: true } : n)));
        setError('');
      } catch (err) {
        if (!stopped) setError(err.message);
        if (err.status === 401 || err.status === 403) return;
      }
      if (stopped) return;
      setLoading(false);
      timer = setTimeout(poll, 10000); // contract: every 10 seconds
    }

    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const markRead = useCallback(async (id) => {
    try {
      const result = await notificationService.markRead(id);
      if (result.read) readIds.current.add(result.id);
      setItems((list) => list.map((n) => (n.id === result.id ? { ...n, read: result.read } : n)));
    } catch (err) {
      setError(err.message);
      if (err.status === 404) setItems((list) => list.filter((n) => n.id !== id));
    }
  }, []);

  const unread = items.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider value={{ items, unread, loading, error, markRead }}>
      {children}
    </NotificationContext.Provider>
  );
}
