import { getToken, clearSession } from '../auth/auth.js';

const BASE_URL = 'http://localhost:5000/api';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(BASE_URL + path, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'Unable to connect to the server. Please try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // expired or invalid token on a protected API: log out
    if (res.status === 401 && auth) {
      clearSession();
      window.location.assign('/investigator/login');
    }
    throw new ApiError(res.status, data?.error || 'Request failed');
  }
  return data;
}

export const login = (investigatorId, password) =>
  request('/auth/login', { method: 'POST', auth: false, body: { investigatorId, password } });
