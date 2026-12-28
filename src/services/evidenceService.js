import { upload } from './api.js';

export const MAX_SIZE = 5 * 1024 * 1024;
const TYPES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

export function fileError(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!TYPES[ext] || (file.type && file.type !== TYPES[ext])) return `${file.name}: only PDF, PNG or JPG is allowed.`;
  if (file.size > MAX_SIZE) return `${file.name}: file is larger than 5 MB.`;
  if (file.size === 0) return `${file.name}: file is empty.`;
  return '';
}

export const uploadEvidence = (complaintId, file, onProgress) =>
  upload(`/complaints/${encodeURIComponent(complaintId)}/evidence`, file, onProgress);
