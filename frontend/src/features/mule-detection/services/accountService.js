import { request } from './apiClient';

const id = encodeURIComponent;
export const RISK_LEVELS = ['HIGH', 'MEDIUM', 'LOW'];

/* The contract only documents the filtered list, so all three levels are requested. */
export async function getAllAccounts(datasetId) {
  const results = await Promise.all(
    RISK_LEVELS.map((r) => request(`/datasets/${id(datasetId)}/accounts?risk=${r}`)));
  const unique = new Map();
  results.forEach((r) => (r.accounts || []).forEach((a) => unique.set(a.accountId, a)));
  return [...unique.values()].sort((a, b) => b.riskScore - a.riskScore);
}

export const getAccount = (datasetId, accountId) =>
  request(`/datasets/${id(datasetId)}/accounts/${id(accountId)}`);
