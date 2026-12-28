import { authRequest } from '../auth/authService.js';
const one = (id) => `/complaints/${encodeURIComponent(id)}`;

export const getDetail = (id) => authRequest(one(id));
export const getStats = () => authRequest('/dashboard');
export const getNotifications = () => authRequest('/notifications');
export const markRead = (id) => authRequest(`/notifications/${encodeURIComponent(id)}`, { method: 'PATCH', body: { read: true } });
export function uploadEvidence(id, file) {
  const body = new FormData();
  body.append('file', file);
  return authRequest(`${one(id)}/evidence`, { method: 'POST', body });
}
// The list has no date or transaction ID, so each record is completed from its detail.
export async function listComplaints() {
  const { complaints } = await authRequest('/complaints');
  return Promise.all(complaints.map((c) => getDetail(c.complaintId).then((d) => ({ ...c, ...d }), () => c)));
}
