// Notification SQL. Phase 07 adds reading and marking as read.

// userId and complaintKey are internal keys. The database rejects a complaint that is not this user's.
export const insertUserNotification = (client, { userId, complaintKey, title, message, type }) => client.query(
  `INSERT INTO notifications (user_id, complaint_id, title, message, type)
   VALUES ($1, $2, $3, $4, $5)`, [userId, complaintKey, title, message, type]);
