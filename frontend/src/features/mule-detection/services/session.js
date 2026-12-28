import { TOKEN_KEY, NAME_KEY, INVESTIGATOR_ID_KEY } from '../config';

const read = (key) => {
  try { return localStorage.getItem(key) || sessionStorage.getItem(key); } catch { return null; }
};

export const getToken = () => read(TOKEN_KEY);

export function decodeJwt(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')));
  } catch { return {}; }
}

/* The login response in the contract has no investigator ID, so it is read from
   the JWT payload (or the stored value). The backend still does authorization. */
export function getSession() {
  const claims = decodeJwt(getToken() || '');
  return {
    investigatorId: claims.investigatorId || read(INVESTIGATOR_ID_KEY) || claims.userId || claims.sub || null,
    name: claims.name || read(NAME_KEY) || null,
  };
}

export function clearSession() {
  try {
    [localStorage, sessionStorage].forEach((s) =>
      [TOKEN_KEY, NAME_KEY, INVESTIGATOR_ID_KEY, 'role'].forEach((k) => s.removeItem(k)));
  } catch { /* storage unavailable */ }
}
