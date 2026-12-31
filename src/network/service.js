import { authRequest } from '../auth/authService.js';
const ds = (id) => `/datasets/${encodeURIComponent(id)}`;

export function uploadDataset(file) {
  const body = new FormData();
  body.append('file', file);
  return authRequest('/datasets', { method: 'POST', body });
}
export const analyze = (id) => authRequest(`${ds(id)}/analyze`, { method: 'POST' });
export const getStatus = (id) => authRequest(ds(id));
export const getGraph = (id) => authRequest(`${ds(id)}/graph`);
export const getAccount = (id, acc) => authRequest(`${ds(id)}/accounts/${encodeURIComponent(acc)}`);
