import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { notificationService } from '../services/notificationService';
import { session } from '../config';

const Ctx = createContext(null);
export const useNotifications = () => useContext(Ctx);

function Provider({ children }) {
  const [list, setList] = useState(null); // null = not loaded yet
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmed, setConfirmed] = useState(() => new Set()); // IDs the backend confirmed as read
  const [busy, setBusy] = useState(() => new Set());
  const inFlight = useRef(new Set());

  const load = useCallback(async (signal) => {
    if (!session.getToken()) return null;
    try {
      const data = await notificationService.list(signal);
      setList(data.notifications);
      setError('');
      return data.notifications;
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message);
      return null;
    }
  }, []);

  // A new request is scheduled only after the previous one ends, so polls never overlap.
  useEffect(() => {
    const ctrl = new AbortController();
    let timer;
    const poll = async () => {
      await load(ctrl.signal);
      if (!ctrl.signal.aborted) timer = setTimeout(poll, 10000);
    };
    poll();
    return () => { ctrl.abort(); clearTimeout(timer); };
  }, [load]);

  // PATCHes one by one (5 at a time). Only confirmed records change on screen.
  const markMany = useCallback(async (ids) => {
    const queue = ids.filter((id) => !inFlight.current.has(id));
    queue.forEach((id) => inFlight.current.add(id));
    setBusy(new Set(inFlight.current));
    setActionError('');
    const done = [];
    const failed = [];
    const worker = async () => {
      for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
        try {
          await notificationService.markRead(id);
          done.push(id);
          setConfirmed((s) => new Set(s).add(id));
        } catch (e) {
          failed.push({ id, message: e.status === 404 ? 'Notification not found, or it is not yours.' : e.message });
          setActionError(failed[failed.length - 1].message);
        }
        inFlight.current.delete(id);
        setBusy(new Set(inFlight.current));
      }
    };
    await Promise.all(Array.from({ length: 5 }, worker));
    return { done, failed };
  }, []);

  const markRead = useCallback((id) => markMany([id]), [markMany]);

  // Overlay confirmed reads so a poll that started before the PATCH cannot undo it.
  const items = list && list.map((n) => (confirmed.has(n.id) ? { ...n, read: true } : n));
  const unread = items ? items.filter((n) => !n.read).length : 0;

  return (
    <Ctx.Provider value={{ items, unread, error: error || actionError, loadError: error, busy, markRead, markMany, reload: load }}>
      {children}
    </Ctx.Provider>
  );
}

// Reuses an outer provider if there is one, so the API is polled only once.
export function NotificationsProvider({ children }) {
  return useContext(Ctx) ? children : <Provider>{children}</Provider>;
}
