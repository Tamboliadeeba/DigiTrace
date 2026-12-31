/* EDIT THIS FILE to match your existing DigiTrace project. */

// Change the URL here only. With Vite you can use import.meta.env.VITE_API_URL.
export const API_BASE_URL =
  (typeof window !== 'undefined' && window.DIGITRACE_API_URL) || 'http://localhost:5000/api';

// The localStorage / sessionStorage keys your login page writes to.
export const TOKEN_KEY = 'token';
export const NAME_KEY = 'name';
export const INVESTIGATOR_ID_KEY = 'investigatorId';

// Point these at the routes that already exist in your app.
export const ROUTES = {
  home: '/investigator/dashboard',
  dashboard: '/investigator/dashboard',
  cases: '/investigator/cases',
  transactions: '/investigator/transactions',
  mule: '/investigator/mule-detection',
  network: '/investigator/network',
  risk: '/investigator/risk',
  reports: '/investigator/reports',
  alerts: '/investigator/alerts',
  profile: '/investigator/profile',
  settings: '/investigator/settings',
  login: '/login',
};

export const ANALYSIS_POLL_MS = 3000;
export const NOTIFICATION_POLL_MS = 10000;
