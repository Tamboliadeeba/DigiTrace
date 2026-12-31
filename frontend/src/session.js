// The ONE place where the login is stored. "Remember me" uses localStorage, otherwise the tab only.
const KEY = 'digitrace.session';

export function getSession() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || localStorage.getItem(KEY));
    return s?.token ? s : null;
  } catch {
    return null;
  }
}
export function saveSession(data, remember = false) {
  clearSession();
  (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(data));
}
export function clearSession() {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
}
