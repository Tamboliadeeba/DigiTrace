import { request } from '../../mule-detection/services/apiClient';
import { decodeJwt, getSession, getToken } from '../../mule-detection/services/session';
import { PROFILE_API } from '../config';

export const can = (name) => Boolean(PROFILE_API[name]);
function call(name, options) {
  if (!can(name)) return Promise.reject(new Error('This feature has no API endpoint yet.'));
  return request(PROFILE_API[name], options);
}

// The backend must take the investigator's identity from the JWT, never from the request.
export const getProfile = () => call('profile');
export const updateProfile = (changes) => call('updateProfile', { method: 'PATCH', body: changes });
export const changePassword = (currentPassword, newPassword) =>
  call('password', { method: 'POST', body: { currentPassword, newPassword } });
export const getLoginActivity = () => call('loginActivity');
export const getDashboard = () => request('/dashboard');

/* What is known without a profile endpoint: the login name and the JWT claims. */
export function sessionProfile() {
  const { investigatorId, name } = getSession();
  const claims = decodeJwt(getToken() || '');
  return {
    fullName: name, investigatorId, role: claims.role || null,
    signedInAt: claims.iat ? new Date(claims.iat * 1000).toISOString() : null,
  };
}
