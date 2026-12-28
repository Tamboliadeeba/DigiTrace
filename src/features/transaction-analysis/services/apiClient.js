import { API_BASE_URL, ROUTES, session } from '../config';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const FALLBACK = {
  400: 'The request was rejected as invalid.',
  403: 'Your account is not permitted to do this. Investigator access is required.',
  404: 'Not found.',
  409: 'This dataset is already being processed.',
};

export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = {};
  const token = session.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method, headers, signal,
      body: body && !isForm ? JSON.stringify(body) : body,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError('Cannot reach the DigiTrace server.', 0);
  }

  if (res.status === 401) {
    session.clear();
    window.location.assign(ROUTES.login);
    throw new ApiError('Your session has expired. Please log in again.', 401);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error || FALLBACK[res.status] || `Request failed (${res.status}).`, res.status);
  return data;
}
