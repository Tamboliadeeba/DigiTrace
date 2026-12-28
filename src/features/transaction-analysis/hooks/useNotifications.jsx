import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { notificationService } from '../services/notificationService';

const Ctx = createContext(null);
export const useNotifications = () => useContext(Ctx);

function Provider({ children }) {
  const [items, setItems] = useState(null); // null = not loaded / unavailable
  const [error, setError] = useState('');

  const load = useCallback(async (signal) => {
    try {
      const data = await notificationService.list(signal);
      setItems(data.notifications);
      setError('');
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message);
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    const timer = setInterval(() => load(ctrl.signal), 10000);
    return () => { clearInterval(timer); ctrl.abort(); };
  }, [load]);

  const markRead = async (id) => {
    try {
      await notificationService.markRead(id);
      setItems((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (e) {
      setError(e.message);
    }
  };

  const unread = items ? items.filter((n) => !n.read).length : 0;
  return <Ctx.Provider value={{ items, unread, error, markRead }}>{children}</Ctx.Provider>;
}

// Reuses an outer provider if there is one, so the API is polled only once.
export function NotificationsProvider({ children }) {
  return useContext(Ctx) ? children : <Provider>{children}</Provider>;
}
