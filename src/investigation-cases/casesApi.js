// API layer for Investigation Cases (DigiTrace API Contract, Draft v1).
// If your project already has an axios/fetch client, replace `request` with it.

let settings = {
  baseUrl: '',               // e.g. 'http://localhost:5000' ('' = same origin / dev proxy)
  getToken: () => null,      // return the JWT from your existing auth session
  onUnauthorized: () => {},  // your existing logout / redirect-to-login
};

/** Call once, where your app sets up authentication. */
export function configureCasesApi(options) {
  settings = { ...settings, ...options };
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
export const isValidId = (id) => ID_PATTERN.test(id);

function safeId(id) {
  if (!isValidId(id)) throw new ApiError('Invalid identifier format.', 400);
  return encodeURIComponent(id);
}

async function request(path, { method = 'GET', body, signal, as = 'json' } = {}) {
  const headers = {};
  const token = settings.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${settings.baseUrl}${path}`, {
      method, headers, signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  if (!res.ok) {
    let message;
    try { message = (await res.json()).error; } catch { /* body was not JSON */ }
    if (res.status === 401) settings.onUnauthorized();
    const fallback = {
      401: 'Your session has expired. Please log in again.',
      403: 'You do not have permission to perform this action.',
      404: 'Record not found.',
    }[res.status] || `Request failed (${res.status}).`;
    throw new ApiError(message || fallback, res.status);
  }

  if (as === 'blob') return res;
  try { return await res.json(); }
  catch { throw new ApiError('The server returned an invalid response.', res.status); }
}

/* ---------- Existing endpoints (Draft v1) ---------- */

export const createCase = ({ complaintId, datasetId }) =>
  request('/api/cases', { method: 'POST', body: { complaintId, datasetId } });

export const getCase = (caseId, signal) =>
  request(`/api/cases/${safeId(caseId)}`, { signal });

export const updateCaseStatus = (caseId, { status, remark }) =>
  request(`/api/cases/${safeId(caseId)}`, {
    method: 'PATCH',
    body: remark ? { status, remark } : { status },
  });

export async function getCaseReport(caseId) {
  const res = await request(`/api/cases/${safeId(caseId)}/report`, { as: 'blob' });
  if (!(res.headers.get('content-type') || '').includes('application/pdf')) {
    throw new ApiError('The server did not return a PDF report.', res.status);
  }
  const blob = await res.blob();
  if (!blob.size) throw new ApiError('The report file is empty.', res.status);
  return blob;
}

export const getDashboard = (signal) => request('/api/dashboard', { signal });
export const getComplaint = (id, signal) => request(`/api/complaints/${safeId(id)}`, { signal });
export const getDataset = (id, signal) => request(`/api/datasets/${safeId(id)}`, { signal });
export const getNotifications = (signal) => request('/api/notifications', { signal });
export const markNotificationRead = (id) =>
  request(`/api/notifications/${safeId(id)}`, { method: 'PATCH', body: { read: true } });

/* ---------- PROPOSED endpoints: only called when enabled in config.js ---------- */

export function listCases(params, signal) {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== '' && v != null),
  ).toString();
  return request(`/api/cases${query ? `?${query}` : ''}`, { signal });
}

export const getCaseStatistics = (signal) => request('/api/cases/statistics', { signal });
