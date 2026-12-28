import { request } from './api.js';

export const listNotifications = () => request('/notifications');
export const markRead = (id) =>
  request(`/notifications/${encodeURIComponent(id)}`, { method: 'PATCH', body: { read: true } });
