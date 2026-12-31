import { api } from '../../transaction-analysis/services/apiClient';

export const casesService = {
  get: (caseId, signal) => api(`/cases/${encodeURIComponent(caseId)}`, { signal }),
};
