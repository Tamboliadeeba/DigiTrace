// The ONE place that talks to the server.
import { getSession, clearSession } from '../session.js';

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function request(path, { method = 'GET', body, blob = false } = {}) {
  const session = getSession();
  const isForm = body instanceof FormData;
  const headers = {};
  if (session) headers.Authorization = `Bearer ${session.token}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  let res;
  try {
    const send = USE_MOCK ? (await import('./mock.js')).mockFetch : fetch;
    res = await send((USE_MOCK ? '/api' : BASE) + path, {
      method, headers, body: body && (isForm ? body : JSON.stringify(body)),
    });
  } catch (err) {
    console.error(err);
    throw new ApiError('Cannot reach the server. Please try again.', 0);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    if (res.status === 401 && session && !path.startsWith('/auth/')) {
      clearSession();
      window.location.assign(session.role === 'investigator' ? '/investigator/login' : '/user/login');
    }
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  }
  return blob ? res.blob() : res.json();
}
