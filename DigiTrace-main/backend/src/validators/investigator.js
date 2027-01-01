import { AppError } from '../utils/AppError.js';

export const STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'];

const invalid = (message) => new AppError(400, 'VALIDATION_ERROR', message);

const checkStatus = (value) => {
  if (!STATUSES.includes(value)) throw invalid(`Status must be one of: ${STATUSES.join(', ')}.`);
  return value;
};

// null means "no filter".
export const checkStatusFilter = (value) => (value === undefined || value === '' ? null : checkStatus(value));

// Only status and remark are read. The investigator comes from the token, never from the body.
export function checkReview(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('Send the update as a JSON object.');
  const status = checkStatus(body.status);
  if (body.remark != null && typeof body.remark !== 'string') throw invalid('Remark must be text.');
  const remark = (body.remark ?? '').trim();
  if (remark.includes('\u0000')) throw invalid('Remark contains an invalid character.');
  if (remark.length > 2000) throw invalid('Remark can be up to 2000 characters.');
  // null keeps the remark already saved.
  return { status, remark: remark || null };
}
