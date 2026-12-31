import { findInvestigatorKey, listAllComplaints, lockComplaint, logReview, updateReview } from '../repositories/investigator.js';
import { insertUserNotification } from '../repositories/notifications.js';
import { AppError } from '../utils/AppError.js';

const PHRASES = { UNDER_REVIEW: 'is under review', RESOLVED: 'has been resolved', REJECTED: 'has been rejected' };

export const reviewQueue = async (db, status) => ({ complaints: await listAllComplaints(db, status) });

// The status, history entry and notification are saved together or not at all.
export async function reviewComplaint(db, investigatorId, complaintId, review) {
  const notFound = new AppError(404, 'NOT_FOUND', 'Complaint not found.');
  if (!/^CMP\d{3,19}$/.test(complaintId)) throw notFound;

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const investigatorKey = await findInvestigatorKey(client, investigatorId);
    // A valid token for an account that no longer exists.
    if (!investigatorKey) throw new AppError(401, 'INVALID_TOKEN', 'Please log in again.');
    const current = await lockComplaint(client, complaintId);
    if (!current) throw notFound;
    // SUBMITTED lets the owner delete evidence, so a reviewed complaint cannot go back to it.
    if (review.status === 'SUBMITTED' && current.status !== 'SUBMITTED') {
      throw new AppError(400, 'INVALID_STATUS', 'A reviewed complaint cannot go back to SUBMITTED.');
    }

    const statusChanged = review.status !== current.status;
    const remarkChanged = review.remark !== null && review.remark !== current.remark;
    let result = { complaintId, status: current.status, remark: current.remark, updatedAt: current.updatedAt };
    // A repeated request changes nothing, so it adds no history and no second notification.
    if (statusChanged || remarkChanged) {
      result = await updateReview(client, current.id, investigatorKey, review);
      await logReview(client, investigatorKey, complaintId,
        { from: current.status, to: review.status, remark: review.remark });
      await insertUserNotification(client, {
        userId: current.user_id,
        complaintKey: current.id,
        title: statusChanged ? 'Complaint status updated' : 'New remark on your complaint',
        message: statusChanged ? `${complaintId} ${PHRASES[review.status]}` : `${complaintId} has a new remark`,
        type: statusChanged ? 'COMPLAINT_STATUS' : 'COMPLAINT_REMARK',
      });
    }
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
