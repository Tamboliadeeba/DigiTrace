// Records export activity (no file contents). Use your own audit service instead if you have one.
const createExportAudit = (pool) => async (e) => {
  await pool.query(
    `INSERT INTO export_audit_logs (investigator_id, action, record_type, format, record_count, status)
     VALUES ($1::text, $2::text, $3::text, $4::text, $5::int, $6::text)`,
    [String(e.actorId), e.action, e.metadata.recordType, e.metadata.format, e.metadata.count ?? null, e.eventStatus]);
};
module.exports = { createExportAudit };
