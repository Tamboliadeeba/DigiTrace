// The ONLY file you should need to edit to fit your existing DigiTrace project.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// Change these to match the routes already in your dashboard.
export const ROUTES = {
  login: '/login',
  dashboard: '/dashboard',
  cases: '/cases',
  transactions: '/transaction-analysis',
  mule: '/mule-detection',
  network: '/network-visualization',
  risk: '/risk-assessment',
  reports: '/reports',
  alerts: '/notifications',
  profile: '/profile',
  settings: '/settings',
};

// Set to true once your Network Visualization page reads `location.state`
// ({ datasetId, transactionId, source, target }).
export const TRACE_SUPPORTED = false;

// Where your existing login stores its values.
const TOKEN_KEY = 'token';
const ROLE_KEY = 'role';
const NAME_KEY = 'name';
const INVESTIGATOR_ID_KEY = 'investigatorId';

function claims(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')));
  } catch {
    return {};
  }
}

export const session = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  getUser() {
    const c = claims(this.getToken() || '');
    return {
      // Used for display only. The backend enforces the real authorisation.
      role: localStorage.getItem(ROLE_KEY) || c.role || null,
      name: localStorage.getItem(NAME_KEY) || c.name || null,
      investigatorId: c.investigatorId || localStorage.getItem(INVESTIGATOR_ID_KEY) || null,
    };
  },
  clear() {
    [TOKEN_KEY, ROLE_KEY, NAME_KEY, INVESTIGATOR_ID_KEY].forEach((k) => localStorage.removeItem(k));
  },
};
