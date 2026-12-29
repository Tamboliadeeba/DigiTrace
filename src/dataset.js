// Remembers which transaction dataset the investigator is working on.
const KEY = 'digitrace.dataset';
export const latestDataset = () => localStorage.getItem(KEY) || 'DS001';
export const rememberDataset = (id) => localStorage.setItem(KEY, id);
