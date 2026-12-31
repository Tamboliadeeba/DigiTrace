import { request } from './apiClient';

export const getNotifications = () => request('/notifications');
export const markRead = (nid) =>
  request(`/notifications/${encodeURIComponent(nid)}`, { method: 'PATCH', body: { read: true } });
