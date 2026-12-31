import { request, ApiError } from '../api/client.js';

const KEY = 'digitrace.session';

export async function loginUser(email, password, remember) {
  const data = await request('/auth/login', { method: 'POST', body: { email, password } });
  if (!data?.token) throw new ApiError('The server sent an unexpected response.', 200);
  if (data.role !== 'user') throw new ApiError('This account cannot sign in to the User Portal.', 403);
  logout();
  // Remember Me keeps the session after the browser closes; otherwise it ends with the tab.
  const store = remember ? localStorage : sessionStorage;
  store.setItem(KEY, JSON.stringify({ token: data.token, role: data.role, name: data.name, email }));
  return data;
}

export function getSession() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function logout() {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
}

// Use this for every protected API call. A 401 ends the session.
export async function authRequest(path, options = {}) {
  const wasInvestigator = getSession()?.role === 'investigator';
  try {
    return await request(path, { ...options, token: getSession()?.token });
  } catch (err) {
    if (err.status === 401) { logout(); if (wasInvestigator) window.location.reload(); else window.location.assign('/user'); }
    throw err;
  }
}

export async function loginInvestigator(investigatorId, password) {
  const data = await request('/auth/login', { method: 'POST', body: { investigatorId, password } });
  if (!data?.token || data.role !== 'investigator') throw new ApiError('This account cannot sign in to the Investigation Portal.', 403);
  logout();
  sessionStorage.setItem(KEY, JSON.stringify({ token: data.token, role: data.role, name: data.name, investigatorId }));
}
