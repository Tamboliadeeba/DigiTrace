/* REPLACE THIS FILE when the backend can store reports (GET /api/reports).
   Today it keeps a small history in this browser, per investigator. Only the
   choices made are stored, never account or transaction data. */
const key = (who) => `digitrace.reports.${who || 'unknown'}`;
const read = (who) => {
  try { return JSON.parse(localStorage.getItem(key(who))) || { reports: [], activity: [] }; }
  catch { return { reports: [], activity: [] }; }
};
const write = (who, data) => {
  try { localStorage.setItem(key(who), JSON.stringify(data)); } catch { /* storage unavailable */ }
  return data;
};

export const load = read;
export const addReport = (who, report) => {
  const d = read(who);
  return write(who, { ...d, reports: [report, ...d.reports].slice(0, 100) });
};
export const addActivity = (who, text) => {
  const d = read(who);
  return write(who, { ...d, activity: [{ text, at: new Date().toISOString() }, ...d.activity].slice(0, 20) });
};
