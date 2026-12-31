import { useCallback, useEffect, useState } from 'react';
import { NOTIFICATION_POLL_MS } from '../config';
import { getNotifications, markRead } from '../services/notificationService';

export function useNotifications() {
  const [items, setItems] = useState(null);
  useEffect(() => {
    let alive = true, timer;
    const poll = async () => {
      try {
        const r = await getNotifications();
        if (alive) setItems(r.notifications || []);
      } catch { /* keep the last known list */ }
      if (alive) timer = setTimeout(poll, NOTIFICATION_POLL_MS);
    };
    poll();
    return () => { alive = false; clearTimeout(timer); };
  }, []);
  const read = useCallback(async (nid) => {
    await markRead(nid);
    setItems((list) => list.map((n) => (n.id === nid ? { ...n, read: true } : n)));
  }, []);
  return { items, unread: items ? items.filter((n) => !n.read).length : 0, read };
}
