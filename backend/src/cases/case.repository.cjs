'use strict';
// All SQL for Phase 11. The "cases" and "case_history" tables come from the
// migration. The complaints and datasets names below are ASSUMPTIONS: edit them.
const SCHEMA = {
  complaints: {
    table: 'complaints', id: 'complaint_id', title: 'title',
    amount: 'amount', status: 'status',
  },
  datasets: { table: 'datasets', id: 'dataset_id', status: 'status' },
};

const q = (name) => `"${name}"`;

// Timestamps are returned in IST (+05:30), as in the API contract.
const ist = (column) => `to_char(${column} AT TIME ZONE 'Asia/Kolkata',
  'YYYY-MM-DD"T"HH24:MI:SS"+05:30"')`;

function createCaseRepository(pool, schema = SCHEMA) {
  const { complaints: c, datasets: d } = schema;

  const caseSelect = `
    SELECT k.case_id AS "caseId", k.status, k.complaint_id AS "complaintId",
           k.dataset_id AS "datasetId", k.created_by AS "createdBy",
           ${ist('k.created_at')} AS "createdAt", ${ist('k.updated_at')} AS "updatedAt",
           c.${q(c.title)} AS "complaintTitle", c.${q(c.amount)} AS amount,
           c.${q(c.status)} AS "complaintStatus", d.${q(d.status)} AS "datasetStatus"
      FROM cases k
      JOIN ${q(c.table)} c ON c.${q(c.id)} = k.complaint_id
      JOIN ${q(d.table)} d ON d.${q(d.id)} = k.dataset_id`;

  const toCase = (row) => ({ ...row, amount: row.amount === null ? null : Number(row.amount) });

  async function addHistory(db, caseId, action, investigatorId, remark) {
    await db.query(
      `INSERT INTO case_history (case_id, action, investigator_id, remark)
       VALUES ($1, $2, $3, $4)`,
      [caseId, action, investigatorId, remark],
    );
  }

  /** Runs work(client) in one transaction: everything is saved, or nothing. */
  async function transaction(work) {
    const client = await pool.connect();
    let broken;
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch((e) => { broken = e; });
      throw err;
    } finally {
      client.release(broken);
    }
  }

  return {
    async findComplaint(complaintId) {
      const { rows } = await pool.query(
        `SELECT * FROM ${q(c.table)} WHERE ${q(c.id)} = $1`, [complaintId]);
      return rows[0] || null;
    },

    async findDataset(datasetId) {
      const { rows } = await pool.query(
        `SELECT * FROM ${q(d.table)} WHERE ${q(d.id)} = $1`, [datasetId]);
      return rows[0] || null;
    },

    createCase({ complaintId, datasetId, investigatorId }) {
      return transaction(async (db) => {
        const { rows } = await db.query(
          `WITH n AS (SELECT nextval('case_number_seq')::text AS v)
           INSERT INTO cases (case_id, complaint_id, dataset_id, created_by)
           SELECT 'CASE' || lpad(v, greatest(3, length(v)), '0'), $1, $2, $3 FROM n
           RETURNING case_id AS "caseId", status`,
          [complaintId, datasetId, investigatorId],
        );
        await addHistory(db, rows[0].caseId, 'CASE_CREATED', investigatorId, null);
        return rows[0];
      });
    },

    async listCases(status) {
      const { rows } = await pool.query(
        `${caseSelect} WHERE ($1::text IS NULL OR k.status = $1)
         ORDER BY k.created_at DESC, k.case_id DESC`,
        [status || null],
      );
      return rows.map(toCase);
    },

    async findCase(caseId) {
      const { rows } = await pool.query(`${caseSelect} WHERE k.case_id = $1`, [caseId]);
      return rows[0] ? toCase(rows[0]) : null;
    },

    async findHistory(caseId) {
      const { rows } = await pool.query(
        `SELECT history_id::int AS id, action, investigator_id AS "by",
                ${ist('created_at')} AS "at", remark
           FROM case_history WHERE case_id = $1 ORDER BY history_id`,
        [caseId],
      );
      return rows;
    },

    /**
     * decide(currentStatus) returns the history action, or throws.
     * The row lock makes simultaneous updates run one after another.
     */
    updateCase({ caseId, status, remark, investigatorId, decide }) {
      return transaction(async (db) => {
        const { rows } = await db.query(
          'SELECT status FROM cases WHERE case_id = $1 FOR UPDATE', [caseId]);
        if (!rows[0]) return null;
        const action = decide(rows[0].status);
        await db.query(
          'UPDATE cases SET status = $2, updated_at = clock_timestamp() WHERE case_id = $1',
          [caseId, status],
        );
        await addHistory(db, caseId, action, investigatorId, remark);
        return { caseId, status };
      });
    },
  };
}

module.exports = { createCaseRepository, SCHEMA };
