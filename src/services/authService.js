// If your project already has a login/session module, replace this file
// and keep the same three exports: getSession, saveSession, clearSession.
const KEY = 'digitrace_session';

export function getSession() {
  try {
    const session = JSON.parse(localStorage.getItem(KEY));
    return session?.token ? session : null;
  } catch {
    return null;
  }
}

export function saveSession({ token, role, name, investigatorId }) {
  localStorage.setItem(KEY, JSON.stringify({ token, role, name, investigatorId }));
}

export function clearSession() {
  localStorage.removeItem(KEY);
}
