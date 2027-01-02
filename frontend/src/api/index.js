// Every backend call used by the pages. "EXTRA" = not in API Contract v1 (see BACKEND_NOTES.md).
import { request } from './client.js';

const id = encodeURIComponent;
const post = (path, body) => request(path, { method: 'POST', body });
const patch = (path, body) => request(path, { method: 'PATCH', body });
const file = (f, extra = {}) => {
  const form = new FormData();
  form.append('file', f);
  Object.entries(extra).forEach(([k, v]) => form.append(k, v));
  return form;
};

export const api = {
  register: (body) => post('/auth/register', body),
  login: (body) => post('/auth/login', body),

  evidenceFile: (cid, eid) => request(`/investigator/complaints/${id(cid)}/evidence/${id(eid)}`, { blob: true }),
  createComplaint: (body) => post('/complaints', body),
  complaints: () => request('/complaints'),
  complaint: (cid) => request(`/complaints/${id(cid)}`),
  uploadEvidence: (cid, f, description) => post(`/complaints/${id(cid)}/evidence`, file(f, description ? { description } : {})),
  deleteEvidence: (cid, eid) => request(`/complaints/${id(cid)}/evidence/${id(eid)}`, { method: 'DELETE' }), // EXTRA

  reviewQueue: (status = '') => request(`/investigator/complaints${status ? `?status=${status}` : ''}`),
  reviewComplaint: (cid, body) => patch(`/investigator/complaints/${id(cid)}`, body),

  uploadDataset: (f) => post('/datasets', file(f)),
  analyze: (ds) => post(`/datasets/${id(ds)}/analyze`),
  dataset: (ds) => request(`/datasets/${id(ds)}`),
  accounts: (ds, risk) => request(`/datasets/${id(ds)}/accounts?risk=${risk}`),
  // The contract filters by one risk level, so all three are requested.
  allAccounts: async (ds) => ({ accounts: (await Promise.all(['HIGH', 'MEDIUM', 'LOW'].map((r) => api.accounts(ds, r)))).flatMap((d) => d.accounts) }),
  account: (ds, acc) => request(`/datasets/${id(ds)}/accounts/${id(acc)}`),
  results: (ds) => request(`/datasets/${id(ds)}/results`),
  graph: (ds, analyse) => request(`/datasets/${id(ds)}/graph${analyse ? '?analyse=1' : ''}`),

  createCase: (body) => post('/cases', body),
  matchComplaint: (cid) => request(`/cases/match?complaintId=${id(cid)}`), // EXTRA
  caseTransactions: (ds, q) => request(`/cases/transactions?datasetId=${id(ds)}&q=${id(q)}`),
  cases: () => request('/cases'), // EXTRA
  caseTrail: (id) => request(`/cases/${encodeURIComponent(id)}/trail`),
  caseById: (c) => request(`/cases/${id(c)}`),
  updateCase: (c, body) => patch(`/cases/${id(c)}`, body),
  reportPreview: (c) => request(`/cases/${id(c)}/report/preview`),
  saveReport: (c, body) => patch(`/cases/${id(c)}/report`, body),
  casePdf: (c) => request(`/cases/${id(c)}/report`, { blob: true }),

  dashboard: () => request('/dashboard'),
  notifications: () => request('/notifications'),
  markRead: (n) => patch(`/notifications/${id(n)}`, { read: true }),
  metrics: () => request('/model/metrics'),

  profile: () => request('/me'), // EXTRA
  saveProfile: (body) => patch('/me', body), // EXTRA
  settings: () => request('/me/settings'),
  saveSettings: (body) => request('/me/settings', { method: 'PUT', body }),
  resetSettings: () => request('/me/settings', { method: 'DELETE' }),
  changePassword: (body) => post('/me/password', body), // EXTRA
  support: (body) => post('/support', body), // EXTRA
};
