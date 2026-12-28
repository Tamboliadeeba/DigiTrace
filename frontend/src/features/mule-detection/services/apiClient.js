import { API_BASE_URL } from '../config';
import { getToken } from './session';

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

let authFailureHandler = () => {};
export const onAuthFailure = (fn) => { authFailureHandler = fn; };

const fallback = {
  401: 'Your session has expired. Please sign in again.',
  403: 'Investigator access is required for this action.',
};

function toError(status, body) {
  if (status === 401) authFailureHandler();
  return new ApiError((body && body.error) || fallback[status] || `Request failed (${status})`, status);
}

export async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(API_BASE_URL + path, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw new ApiError('Cannot reach the DigiTrace server. Check that the backend is running.', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw toError(res.status, data);
  if (data === null) throw new ApiError('The server returned an invalid response.', res.status);
  return data;
}

// XMLHttpRequest is used because fetch cannot report upload progress.
export function upload(path, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', API_BASE_URL + path);
    const token = getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let data = null;
      try { data = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300 && data) resolve(data);
      else reject(toError(xhr.status, data));
    };
    xhr.onerror = () => reject(new ApiError('Upload failed. Check your connection.', 0));
    xhr.send(formData);
  });
}
