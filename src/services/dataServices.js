// Backend calls used by both dashboards. Only shared endpoints are used by investigators.
import { API_BASE, ApiError, apiRequest, toResult } from './apiConfig.js';
import { getSession } from './authService.js';

export const authApi = {
  login: (email, password) =>
    apiRequest('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  investigatorLogin: (investigatorId, password) =>
    apiRequest('/auth/login', { method: 'POST', body: { investigatorId, password }, auth: false })
};

export const dashboardService = {
  get: (signal) => apiRequest('/dashboard', { signal })
};

export const complaintService = {
  list: (signal) => apiRequest('/complaints', { signal }),
  get: (id, signal) => apiRequest(`/complaints/${encodeURIComponent(id)}`, { signal }),
  create: ({ title, description, amount, transactionId, incidentDate }) =>
    apiRequest('/complaints', {
      method: 'POST',
      body: { title, description, amount, transactionId, incidentDate }
    })
};

export const notificationService = {
  list: (signal) => apiRequest('/notifications', { signal }),
  markRead: (id) =>
    apiRequest(`/notifications/${encodeURIComponent(id)}`, { method: 'PATCH', body: { read: true } })
};

export const evidenceService = {
  // XMLHttpRequest is used because fetch cannot report upload progress.
  upload(complaintId, file, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/complaints/${encodeURIComponent(complaintId)}/evidence`);
      xhr.setRequestHeader('Authorization', `Bearer ${getSession()?.token}`);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => {
        let body = null;
        try {
          body = JSON.parse(xhr.responseText);
        } catch {
          /* non-JSON error page */
        }
        try {
          resolve(toResult(xhr.status, body));
        } catch (err) {
          reject(err);
        }
      };
      xhr.onerror = () => reject(new ApiError('Upload failed. Check your connection.', 0));
      const form = new FormData();
      form.append('file', file);
      xhr.send(form);
    });
  }
};
