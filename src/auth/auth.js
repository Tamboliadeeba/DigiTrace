// Shared session for users and investigators.
// Agar aapka User Login token kisi aur key mein save karta hai, to sirf is file ko badlo.
const TOKEN = 'dt_token';
const NAME = 'dt_name';

export const LOGIN_PATH = { user: '/user/login', investigator: '/investigator/login' };

// UI check only. Backend must verify signature, role and ownership.
function payload(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')));
  } catch {
    return null;
  }
}

export function saveSession(token, name) {
  sessionStorage.setItem(TOKEN, token);
  sessionStorage.setItem(NAME, name || '');
}

export function clearSession() {
  sessionStorage.removeItem(TOKEN);
  sessionStorage.removeItem(NAME);
}

export const getName = () => sessionStorage.getItem(NAME) || '';

export function getToken(role) {
  const token = sessionStorage.getItem(TOKEN);
  if (!token) return null;
  const data = payload(token);
  if (!data || (data.exp && data.exp * 1000 <= Date.now())) {
    clearSession();
    return null;
  }
  if (role && data.role && data.role !== role) return null;
  return token;
}
