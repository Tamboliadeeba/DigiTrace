// All complaint SQL. Values are always passed as parameters.

// One statement, so the complaint and its audit entry are saved together or not at all.
export const insertComplaint = async (db, userId, c) => (await db.query(`
  WITH created AS (
    INSERT INTO complaints (user_id, title, description, amount, incident_date, category,
                            transaction_id, transaction_date, payment_method, bank_name, recipient,
                            recipient_name, recipient_upi_id, recipient_account_details)
    SELECT id, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14 FROM users WHERE user_id = $1
    RETURNING user_id, complaint_id, status
  ), logged AS (
    INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details)
    SELECT user_id, 'COMPLAINT_CREATED', 'complaint', complaint_id, jsonb_build_object('status', status) FROM created
  ), told AS (
    INSERT INTO notifications (investigator_id, title, message, type)
    SELECT i.id, 'New complaint received', created.complaint_id || ' is waiting for review', 'NEW_COMPLAINT'
    FROM investigators i, created WHERE i.status = 'ACTIVE'
  )
  SELECT complaint_id AS "complaintId", status FROM created`,
  [userId, c.title, c.description, c.amount, c.incidentDate, c.category,
    c.transactionId, c.transactionDate, c.paymentMethod, c.bankName, c.recipient,
    c.recipientName, c.recipientUPIId, c.recipientAccountDetails])).rows[0];

export const listComplaints = async (db, userId) => (await db.query(`
  SELECT c.complaint_id AS "complaintId", c.title, c.amount::float8 AS amount, c.status, c.category,
         c.transaction_id AS "transactionId",
         to_char(c.incident_date, 'YYYY-MM-DD') AS "incidentDate", c.created_at AS "createdAt",
         COALESCE((SELECT json_agg(json_build_object('evidenceId', e.evidence_id, 'fileName', e.original_name) ORDER BY e.id)
                   FROM evidence e WHERE e.complaint_id = c.id AND e.deleted_at IS NULL), '[]') AS evidence
  FROM complaints c JOIN users u ON u.id = c.user_id
  WHERE u.user_id = $1
  ORDER BY c.created_at DESC, c.id DESC`, [userId])).rows;

// ownerId is null only for investigators.
export const findComplaint = async (db, complaintId, ownerId) => (await db.query(`
  SELECT c.complaint_id AS "complaintId", c.title, c.description, c.amount::float8 AS amount, c.status, c.category,
         c.transaction_id AS "transactionId", to_char(c.incident_date, 'YYYY-MM-DD') AS "incidentDate",
         to_char(c.transaction_date, 'YYYY-MM-DD') AS "transactionDate", c.payment_method AS "paymentMethod",
         c.bank_name AS "bankName", c.recipient, c.recipient_name AS "recipientName",
         c.recipient_upi_id AS "recipientUPIId", c.recipient_account_details AS "recipientAccountDetails",
         c.remark, u.name AS "userName",
         EXISTS (SELECT 1 FROM cases k WHERE k.complaint_id = c.id) AS "hasCase",
         c.created_at AS "createdAt", c.updated_at AS "updatedAt",
         COALESCE((SELECT json_agg(json_build_object('evidenceId', e.evidence_id, 'fileName', e.original_name, 'fileType', e.mime_type,
                     'size', e.size_bytes, 'uploadedAt', e.uploaded_at, 'description', e.description) ORDER BY e.id)
                   FROM evidence e WHERE e.complaint_id = c.id AND e.deleted_at IS NULL), '[]') AS evidence
  FROM complaints c JOIN users u ON u.id = c.user_id
  WHERE c.complaint_id = $1 AND ($2::text IS NULL OR u.user_id = $2)`, [complaintId, ownerId])).rows[0];
