import { api } from './apiClient';

const ds = (id) => `/datasets/${encodeURIComponent(id)}`;

export const datasetService = {
  upload(file) {
    const form = new FormData();
    form.append('file', file);
    return api('/datasets', { method: 'POST', body: form });
  },
  analyze: (id) => api(`${ds(id)}/analyze`, { method: 'POST' }),
  status: (id, signal) => api(ds(id), { signal }),
  graph: (id, signal) => api(`${ds(id)}/graph`, { signal }),
  accounts: (id, risk, signal) => api(`${ds(id)}/accounts?risk=${encodeURIComponent(risk)}`, { signal }),
  account: (id, accountId, signal) => api(`${ds(id)}/accounts/${encodeURIComponent(accountId)}`, { signal }),
};
