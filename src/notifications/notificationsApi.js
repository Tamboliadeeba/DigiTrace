// request(method, path, body) must use your src/api/client.js and return JSON
const base = '/api/notifications';
export const createNotificationsApi = (request) => ({
  list: (params = {}) => request('GET', `${base}?${new URLSearchParams(params)}`),
  unread: () => request('GET', `${base}/unread-count`),
  setRead: (id, read) => request('PATCH', `${base}/${id}`, { read }),
  readAll: () => request('PATCH', `${base}/read-all`),
  preferences: () => request('GET', `${base}/preferences`),
  savePreference: (category, enabled) => request('PATCH', `${base}/preferences`, { preferences: { [category]: enabled } }),
});

const items = [{ id: 'NTF001', title: 'Complaint status updated', message: 'CMP001 is under review (mock)', read: false,
  priority: 'LOW', category: 'COMPLAINT', resourceType: 'complaint', resourceId: 'CMP001', createdAt: '2026-12-31T09:00:00Z' }];
const prefs = { COMPLAINT: true, SYSTEM: true };
export const mockNotificationsApi = {
  list: async ({ filter } = {}) => {
    const out = items.filter((n) => !filter || filter === 'all' || (filter === 'unread' ? !n.read : filter === 'read' ? n.read : n.priority === filter.toUpperCase()));
    return { notifications: out.map((n) => ({ ...n })), total: out.length, page: 1, limit: 20 };
  },
  unread: async () => ({ count: items.filter((n) => !n.read).length }),
  setRead: async (id, read) => { items.find((n) => n.id === id).read = read; },
  readAll: async () => items.forEach((n) => { n.read = true; }),
  preferences: async () => ({ preferences: { ...prefs } }),
  savePreference: async (c, v) => { prefs[c] = v; },
};
