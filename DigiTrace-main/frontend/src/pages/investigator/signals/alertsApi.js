// request(method, path, body) must use your src/api/client.js (token + errors) and return JSON
export const createAlertsApi = (request) => {
  const base = '/api/investigator/alerts';
  return {
    list: (params) => request('GET', `${base}?${new URLSearchParams(params)}`),
    stats: () => request('GET', `${base}/statistics`),
    get: (id) => request('GET', `${base}/${id}`),
    setStatus: (id, status, remarks) => request('PATCH', `${base}/${id}/status`, { status, remarks }),
  };
};

const sample = [{ id: 1, alertType: 'HIGH_RISK_ACCOUNT', severity: 'HIGH', status: 'NEW', title: 'High-risk account ACC_A (mock)',
  description: 'Money split into 3 accounts within 5 minutes', datasetId: 'DS001', riskScore: 87, history: [] }];

export const mockAlertsApi = {
  list: async (p) => {
    const alerts = sample.filter((a) => (!p.status || a.status === p.status) && (!p.severity || a.severity === p.severity));
    return { alerts, total: alerts.length, page: 1, limit: 20 };
  },
  stats: async () => ({ bySeverity: { HIGH: 1 }, byStatus: { NEW: 1 }, last24Hours: 1 }),
  get: async (id) => ({ ...sample.find((a) => a.id === id) }),
  setStatus: async (id, status) => { sample.find((a) => a.id === id).status = status; return { id, status }; },
};
