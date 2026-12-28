// Token lives in sessionStorage: it is cleared when the tab is closed.
const TOKEN = 'dt_token';
const NAME = 'dt_name';

// Reads the JWT payload only to check role/expiry in the UI.
// The backend must still verify the signature and role on every request.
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

export const getName = () => sessionStorage.getItem(NAME) || 'Investigator';

export function getToken() {
  const token = sessionStorage.getItem(TOKEN);
  if (!token) return null;
  const data = payload(token);
  const expired = data?.exp && data.exp * 1000 <= Date.now();
  if (!data || expired || (data.role && data.role !== 'investigator')) {
    clearSession();
    return null;
  }
  return token;
}
