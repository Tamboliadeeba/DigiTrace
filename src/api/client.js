export const API_BASE = import.meta.env?.VITE_API_URL ?? 'http://localhost:5000/api';

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  const form = body instanceof FormData;
  if (body && !form) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(API_BASE + path, { method, headers, body: form ? body : body && JSON.stringify(body) });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const fallback = { 400: 'Missing or invalid input.', 401: 'Incorrect email or password.', 403: 'You do not have access.' };
    const message = res.status >= 500
      ? 'Something went wrong on our side. Please try again later.'
      : data?.error || fallback[res.status] || 'The request failed.';
    throw new ApiError(message, res.status);
  }
  return data;
}
