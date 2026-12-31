// Display preferences, stored per investigator ON THIS DEVICE.
// API Contract Draft v1 has no preferences endpoint.
import { ROUTES, session } from '../transaction-analysis/config';

export const DEFAULT_PREFS = {
  timeZone: 'Asia/Kolkata',
  dateFormat: 'DD MMM YYYY',
  language: 'en',
  defaultView: 'overview',
  analyticsDisplay: 'combined',
  rowsPerPage: 10,
  dateRange: 30,
};

export const OPTIONS = {
  timeZone: [
    ['Asia/Kolkata', '(GMT+05:30) India Standard Time'], ['UTC', '(GMT+00:00) UTC'],
    ['Asia/Dubai', 'Gulf Standard Time'], ['Asia/Singapore', 'Singapore Time'],
    ['Europe/London', 'United Kingdom Time'], ['America/New_York', 'US Eastern Time'],
  ],
  dateFormat: ['DD MMM YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].map((f) => [f, f]),
  language: [['en', 'English']],
  // Keep only the views that exist in your app.
  defaultView: [
    ['overview', 'Investigation Overview'], ['transactions', 'Transaction Analysis'], ['mule', 'Mule Account Detection'],
    ['network', 'Network Visualization'], ['risk', 'Risk Assessment'],
  ],
  analyticsDisplay: [['charts', 'Charts & Graphs'], ['tables', 'Tables & Data'], ['combined', 'Combined View']],
  rowsPerPage: [10, 25, 50, 100].map((n) => [n, String(n)]),
  dateRange: [7, 30, 90].map((n) => [n, `Last ${n} Days`]),
};

const key = () => `digitrace.prefs.${session.getUser().investigatorId || 'default'}`;
let cache = null;

// Ignores anything that is not one of the allowed options.
const clean = (raw) => Object.fromEntries(Object.entries(DEFAULT_PREFS).map(([k, fallback]) =>
  [k, OPTIONS[k].some(([v]) => v === raw?.[k]) ? raw[k] : fallback]));

export function getPrefs() {
  const k = key();
  if (cache?.k !== k) {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(k)); } catch { /* use defaults */ }
    cache = { k, value: clean(raw) };
  }
  return cache.value;
}

export function savePrefs(next) {
  const value = clean(next);
  localStorage.setItem(key(), JSON.stringify(value)); // throws if storage is blocked
  cache = { k: key(), value };
  return value;
}

// Call after login: navigate(defaultViewPath())
export function defaultViewPath() {
  const view = getPrefs().defaultView;
  return view === 'overview' ? ROUTES.dashboard : ROUTES[view];
}
