// All investigator review SQL. Values are always passed as parameters.

export const listAllComplaints = async (db, status) => (await db.query(`
  SELECT c.complaint_id AS "complaintId", u.name AS "userName", c.title, c.amount::float8 AS amount, c.status, c.category,
         to_char(c.incident_date, 'YYYY-MM-DD') AS "incidentDate", c.remark,
         c.transaction_id AS "transactionId", to_char(c.transaction_date, 'YYYY-MM-DD') AS "transactionDate",
         c.payment_method AS "paymentMethod", c.bank_name AS "bankName", c.recipient, c.recipient_name AS "recipientName",
         c.recipient_upi_id AS "recipientUPIId", c.recipient_account_details AS "recipientAccountDetails",
         c.created_at AS "createdAt", c.updated_at AS "updatedAt",
         COALESCE((SELECT json_agg(json_build_object('evidenceId', e.evidence_id, 'fileName', e.original_name) ORDER BY e.id)
                   FROM evidence e WHERE e.complaint_id = c.id AND e.deleted_at IS NULL), '[]') AS evidence
  FROM complaints c JOIN users u ON u.id = c.user_id
  WHERE ($1::text IS NULL OR c.status = $1)
  ORDER BY c.created_at DESC, c.id DESC`, [status])).rows;

export const findInvestigatorKey = async (client, investigatorId) => (await client.query(
  'SELECT id FROM investigators WHERE investigator_id = $1', [investigatorId])).rows[0]?.id;

// The row lock makes two updates (or an evidence delete) wait for each other.
export const lockComplaint = async (client, complaintId) => (await client.query(
  `SELECT id, user_id, status, remark, updated_at AS "updatedAt"
   FROM complaints WHERE complaint_id = $1 FOR UPDATE`, [complaintId])).rows[0];

// The first investigator to act stays in charge. Every actor is recorded in audit_logs.
export const updateReview = async (client, id, investigatorKey, { status, remark }) => (await client.query(
  `UPDATE complaints
   SET status = $2, remark = COALESCE($3, remark), assigned_investigator_id = COALESCE(assigned_investigator_id, $4)
   WHERE id = $1
   RETURNING complaint_id AS "complaintId", status, remark, updated_at AS "updatedAt"`,
  [id, status, remark, investigatorKey])).rows[0];

export const logReview = (client, investigatorKey, complaintId, details) => client.query(
  `INSERT INTO audit_logs (actor_investigator_id, action, entity_type, entity_id, details)
   VALUES ($1, 'COMPLAINT_REVIEWED', 'complaint', $2, $3)`, [investigatorKey, complaintId, details]);
