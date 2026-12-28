import { request } from './apiClient';

export const getComplaintsUnderReview = () => request('/investigator/complaints?status=UNDER_REVIEW');
export const createCase = (complaintId, datasetId) =>
  request('/cases', { method: 'POST', body: { complaintId, datasetId } });
