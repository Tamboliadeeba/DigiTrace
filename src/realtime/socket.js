import { io } from 'socket.io-client';

const EVENTS = ['notification:new', 'notification:read', 'alert:new', 'alert:updated', 'dataset:processing',
  'dataset:completed', 'dataset:failed', 'complaint:new', 'complaint:status_updated', 'case:created', 'case:updated'];
const listeners = new Set(), statusListeners = new Set(), seen = new Set();
let socket = null;
let status = 'DISCONNECTED';

const setStatus = (next) => { status = next; statusListeners.forEach((fn) => fn(next)); };
const dispatch = (event, payload) => listeners.forEach((fn) => fn(event, payload));

export function connectRealtime({ url, getToken }) {
  if (socket || import.meta.env.VITE_USE_MOCK === 'true') return;
  setStatus('CONNECTING');
  socket = io(url, { auth: (cb) => cb({ token: getToken() }) });
  socket.on('connect', () => { setStatus('CONNECTED'); dispatch('sync'); }); // reload missed data
  socket.on('disconnect', () => setStatus(socket?.active ? 'RECONNECTING' : 'DISCONNECTED'));
  socket.on('connect_error', () => setStatus(socket?.active ? 'RECONNECTING' : 'DISCONNECTED'));
  EVENTS.forEach((event) => socket.on(event, (payload, ack) => {
    if (typeof ack === 'function') ack(); // confirms delivery to the server
    if (seen.has(payload.eventId)) return;
    seen.add(payload.eventId);
    if (seen.size > 500) seen.delete(seen.values().next().value);
    dispatch(event, payload);
  }));
}

export function disconnectRealtime() { // call on logout
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = null;
  seen.clear();
  setStatus('DISCONNECTED');
}

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const subscribeStatus = (fn) => { statusListeners.add(fn); return () => statusListeners.delete(fn); };
export const getStatus = () => status;
