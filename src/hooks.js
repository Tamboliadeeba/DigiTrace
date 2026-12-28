import { useCallback, useEffect, useState } from 'react';
import { listNotifications, markRead } from './services/notificationService.js';

// Polls every 10 seconds, as the API contract says.
export function useNotifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await listNotifications();
      setItems(data?.notifications || []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
  }, [load]);

  const read = async (id) => {
    try {
      await markRead(id);
      setItems((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (e) {
      setError(e.message);
    }
  };

  return { items, loading, error, read, unread: items.filter((n) => !n.read).length };
}
