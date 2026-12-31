import { api } from './apiClient';

export const notificationService = {
  list: (signal) => api('/notifications', { signal }),
  markRead: (id) => api(`/notifications/${encodeURIComponent(id)}`, { method: 'PATCH', body: { read: true } }),
};
