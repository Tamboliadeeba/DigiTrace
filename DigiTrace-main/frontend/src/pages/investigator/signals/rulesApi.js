// request(method, path, body) must use your src/api/client.js and return JSON
export const createRulesApi = (request) => {
  const base = '/api/investigator/fraud-rules';
  return {
    list: () => request('GET', base),
    stats: () => request('GET', `${base}/statistics`),
    get: (id) => request('GET', `${base}/${id}`),
    update: (id, body) => request('PATCH', `${base}/${id}`, body),
    setEnabled: (id, enabled) => request('PATCH', `${base}/${id}/status`, { enabled }),
    results: (datasetId) => request('GET', `/api/datasets/${encodeURIComponent(datasetId)}/rule-results`),
  };
};

const rule = { ruleId: 'BR003', name: 'Rapid fund distribution (mock)', category: 'DISTRIBUTION', severity: 'HIGH', enabled: true,
  description: 'Incoming funds quickly sent to several accounts.', explanation: 'Possible rapid distribution.', params: { windowMinutes: 30 }, matches: 0, history: [], updatedAt: '2026-12-31T00:00:00Z' };
export const mockRulesApi = {
  list: async () => ({ rules: [{ ...rule }], canManage: true }),
  stats: async () => ({ total: 1, active: rule.enabled ? 1 : 0, disabled: rule.enabled ? 0 : 1, rulesTriggered: 0, highFindings: 0 }),
  get: async () => ({ ...rule }),
  update: async (id, body) => Object.assign(rule, body),
  setEnabled: async (id, enabled) => Object.assign(rule, { enabled }),
  results: async () => ({ accounts: [] }),
};
