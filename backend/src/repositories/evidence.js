// All evidence SQL. Values are always passed as parameters.

export const ownsComplaint = async (db, complaintId, userId) => (await db.query(
  'SELECT 1 FROM complaints c JOIN users u ON u.id = c.user_id WHERE c.complaint_id = $1 AND u.user_id = $2',
  [complaintId, userId])).rowCount > 0;

// One statement, so the evidence row and its audit entry are saved together or not at all.
export const insertEvidence = async (db, e) => (await db.query(`
  WITH created AS (
    INSERT INTO evidence (complaint_id, uploaded_by, original_name, storage_key, mime_type, size_bytes, description, content)
    SELECT c.id, c.user_id, $3, $4, $5, $6, $7, $8 FROM complaints c JOIN users u ON u.id = c.user_id
    WHERE c.complaint_id = $1 AND u.user_id = $2
    RETURNING uploaded_by, evidence_id, original_name, mime_type, size_bytes, uploaded_at, description
  ), logged AS (
    INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details)
    SELECT uploaded_by, 'EVIDENCE_UPLOADED', 'evidence', evidence_id, jsonb_build_object('complaintId', $1::text) FROM created
  )
  SELECT evidence_id AS "evidenceId", original_name AS "fileName", mime_type AS "fileType",
         size_bytes AS size, uploaded_at AS "uploadedAt", description FROM created`,
  [e.complaintId, e.userId, e.fileName, e.storageKey, e.mime, e.size, e.description, e.content])).rows[0];

// The row lock stops the complaint's status changing while its evidence is being removed.
export const lockOwnComplaint = async (client, complaintId, userId) => (await client.query(
  `SELECT c.id, c.user_id, c.status, EXISTS (SELECT 1 FROM cases k WHERE k.complaint_id = c.id) AS "hasCase"
   FROM complaints c JOIN users u ON u.id = c.user_id
   WHERE c.complaint_id = $1 AND u.user_id = $2 FOR UPDATE OF c`, [complaintId, userId])).rows[0];

export const findEvidence = async (client, complaint, evidenceId) => (await client.query(
  'SELECT id, storage_key FROM evidence WHERE complaint_id = $1 AND evidence_id = $2 AND deleted_at IS NULL FOR UPDATE',
  [complaint.id, evidenceId])).rows[0];

export async function markDeleted(client, complaint, evidence, evidenceId) {
  await client.query('UPDATE evidence SET deleted_at = now(), content = NULL WHERE id = $1', [evidence.id]);
  await client.query(`INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id)
    VALUES ($1, 'EVIDENCE_DELETED', 'evidence', $2)`, [complaint.user_id, evidenceId]);
}
