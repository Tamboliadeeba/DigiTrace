import { request, upload } from './apiClient';

const id = encodeURIComponent;
export const REQUIRED_COLUMNS = ['transaction_id', 'from_account', 'to_account', 'amount', 'timestamp'];

export async function validateCsv(file) {
  if (!file.name.toLowerCase().endsWith('.csv')) return 'Please choose a .csv file.';
  const head = (await file.slice(0, 4096).text()).replace(/^\uFEFF/, '').split(/\r?\n/)[0];
  const cols = head.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
  const missing = REQUIRED_COLUMNS.filter((c) => !cols.includes(c));
  return missing.length ? `Missing required columns: ${missing.join(', ')}` : null;
}

export function uploadDataset(file, onProgress) {
  const form = new FormData();
  form.append('file', file);
  return upload('/datasets', form, onProgress);
}
export const startAnalysis = (datasetId) => request(`/datasets/${id(datasetId)}/analyze`, { method: 'POST' });
export const getDataset = (datasetId) => request(`/datasets/${id(datasetId)}`);
export const getGraph = (datasetId) => request(`/datasets/${id(datasetId)}/graph`);
