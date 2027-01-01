import { findComplaint, insertComplaint, listComplaints } from '../repositories/complaints.js';
import { AppError } from '../utils/AppError.js';
import { deletionLock } from './evidence.js';

export async function createComplaint(db, user, input) {
  const created = await insertComplaint(db, user.id, input);
  // A valid token for an account that no longer exists.
  if (!created) throw new AppError(401, 'INVALID_TOKEN', 'Please log in again.');
  return created;
}

export const myComplaints = async (db, user) => ({ complaints: await listComplaints(db, user.id) });

export async function complaintDetails(db, user, complaintId) {
  const complaint = /^CMP\d{3,19}$/.test(complaintId)
    && await findComplaint(db, complaintId, user.role === 'investigator' ? null : user.id);
  // The same answer for "missing" and "not yours", so IDs cannot be probed.
  if (!complaint) throw new AppError(404, 'NOT_FOUND', 'Complaint not found.');
  const { hasCase, ...fields } = complaint;
  return { ...fields, evidenceLock: deletionLock(complaint) };
}
