// request(method, path, body) must use your src/api/client.js and return JSON
export const createModelApi = (request) => ({
  overview: () => request('GET', '/api/model/overview'),
  versions: () => request('GET', '/api/model/versions'),
  details: (id) => request('GET', `/api/model/versions/${id}`),
  drift: () => request('GET', '/api/model/drift'),
  retrain: (datasetId) => request('POST', '/api/model/retraining', { datasetId }),
  job: (id) => request('GET', `/api/model/retraining/${id}`),
  change: (id, action) => request('POST', `/api/model/versions/${id}/${action}`),
});

const v1 = { versionId: 'v1', algorithm: 'mock', status: 'ACTIVE', metrics: null, trainedAt: null };
export const mockModelApi = {
  overview: async () => ({ active: v1, statistics: { total: 0 }, driftStatus: null, canManage: false }),
  versions: async () => ({ versions: [v1] }),
  details: async () => ({ ...v1, evaluations: [] }),
  drift: async () => ({ results: [], checkedAt: null }),
};
