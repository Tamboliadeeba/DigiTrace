// PROPOSED endpoints (see API_GAP_REPORT.md). Nothing here is called unless its flag is on.
import { api } from '../../transaction-analysis/services/apiClient';

const put = (path, body) => api(path, { method: 'PUT', body });
const post = (path, body) => api(path, { method: 'POST', body });

export const settingsService = {
  getAccount: () => api('/settings/account'),
  saveAccount: (body) => put('/settings/account', body),
  getNotifications: () => api('/settings/notifications'),
  saveNotifications: (preferences) => put('/settings/notifications', { preferences }),
  getDashboard: () => api('/settings/dashboard'),
  saveDashboard: (body) => put('/settings/dashboard', body),
  reset: () => post('/settings/reset'),
  getSecurity: () => api('/settings/security'),
  setLoginVerification: (enabled) => put('/settings/login-verification', { enabled }),
  changePassword: (currentPassword, newPassword) => put('/auth/password', { currentPassword, newPassword }),
  setup2fa: () => post('/auth/2fa/setup'),
  verify2fa: (code) => post('/auth/2fa/verify', { code }),
  disable2fa: (code, password) => post('/auth/2fa/disable', { code, password }),
  sessions: () => api('/auth/sessions'),
  revokeSession: (id) => api(`/auth/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  loginHistory: () => api('/auth/login-history'),
};
