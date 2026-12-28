import { getToken, clearSession, LOGIN_PATH } from '../auth/auth.js';

export const BASE_URL = 'http://localhost:5000/api';
const OFFLINE = 'Unable to connect to the server. Please try again.';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function handleUnauthorized() {
  clearSession();
  const role = window.location.pathname.startsWith('/investigator') ? 'investigator' : 'user';
  window.location.assign(LOGIN_PATH[role]);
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
    throw new ApiError(0, OFFLINE);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && auth) handleUnauthorized();
    const fallback = res.status === 403 ? 'You are not allowed to do this.' : 'Something went wrong. Please try again.';
    throw new ApiError(res.status, data?.error || fallback);
  }
  return data;
}

// XMLHttpRequest is used because fetch cannot report upload progress.
export function upload(path, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', BASE_URL + path);
    const token = getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onerror = () => reject(new ApiError(0, OFFLINE));
    xhr.onload = () => {
      let data = null;
      try { data = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data);
      if (xhr.status === 401) handleUnauthorized();
      reject(new ApiError(xhr.status, data?.error || 'Upload failed'));
    };
    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

export const login = (investigatorId, password) =>
  request('/auth/login', { method: 'POST', auth: false, body: { investigatorId, password } });
