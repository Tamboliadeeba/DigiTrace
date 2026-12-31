import { getSession, clearSession } from './authService.js';

export const API_BASE = 'http://localhost:5000/api';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// Shared response handling: { "error": "..." } format, 401 and 403.
export function toResult(status, body, auth = true) {
  if (status >= 200 && status < 300) return body;
  const message = body?.error || `Request failed (${status})`;
  if (auth && status === 401) {
    clearSession();
    window.location.hash = '#/login';
  }
  if (auth && status === 403) window.dispatchEvent(new CustomEvent('digitrace:forbidden'));
  throw new ApiError(message, status);
}

export async function apiRequest(path, { method = 'GET', body, auth = true, signal } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (auth) headers.Authorization = `Bearer ${getSession()?.token}`;

  let response;
  try {
    response = await fetch(API_BASE + path, {
      method,
      headers,
      signal,
      body: body ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the DigiTrace server.', 0);
  }
  const data = await response.json().catch(() => null);
  if (response.ok && data === null) throw new ApiError('Invalid response from server.', response.status);
  return toResult(response.status, data, auth);
}
