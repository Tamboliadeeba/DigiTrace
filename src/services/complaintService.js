import { request } from './api.js';

export const createComplaint = (body) => request('/complaints', { method: 'POST', body });
export const listComplaints = () => request('/complaints');
export const getComplaint = (id) => request(`/complaints/${encodeURIComponent(id)}`);
