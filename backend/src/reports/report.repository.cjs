'use strict';
// Read-only SQL. Check these names against your database.
// "optional" columns may be missing: they then print as "Not recorded".
// Only the columns listed here ever reach the report (no file paths, no emails).
const SCHEMA = {
  complaints: {
    table: 'complaints', id: 'complaint_id',
    optional: {
      title: 'title', category: 'category', amount: 'amount', status: 'status',
      description: 'description', incidentDate: 'incident_date',
      transactionId: 'transaction_id',
    },
  },
  datasets: {
    table: 'datasets', id: 'dataset_id', status: 'status',
    optional: {
      filename: 'original_filename', uploadedAt: 'created_at',
      uploadedBy: 'uploaded_by', completedAt: 'completed_at',
    },
  },
  transactions: {
    table: 'transactions', datasetId: 'dataset_id', id: 'transaction_id',
    from: 'from_account', to: 'to_account', amount: 'amount', time: 'timestamp',
  },
  results: {
    table: 'account_results', datasetId: 'dataset_id', accountId: 'account_id',
    score: 'risk_score', level: 'risk_level',
    optional: { reasons: 'reasons', modelVersion: 'model_version', indicators: 'features' },
  },
};

const q = (name) => `"${name}"`;
const pick = (row, columns) => Object.fromEntries(
  Object.entries(columns).map(([key, column]) => [key, row[column] ?? null]));
const ist = (column) => `to_char(${column} AT TIME ZONE 'Asia/Kolkata',
  'YYYY-MM-DD"T"HH24:MI:SS"+05:30"')`;

function createReportRepository(pool, schema = SCHEMA) {
  const {
    complaints: c, datasets: d, transactions: t, results: r,
  } = schema;

  function reader(db) {
    return {
      async findCase(caseId) {
        const { rows } = await db.query(
          `SELECT case_id AS "caseId", status, complaint_id AS "complaintId",
                  dataset_id AS "datasetId", created_by AS "createdBy",
                  ${ist('created_at')} AS "createdAt"
             FROM cases WHERE case_id = $1`, [caseId]);
        return rows[0] || null;
      },

      async findComplaint(complaintId) {
        const { rows } = await db.query(
          `SELECT to_jsonb(x) AS row FROM ${q(c.table)} x WHERE ${q(c.id)} = $1`, [complaintId]);
        if (!rows[0]) return null;
        return { complaintId, ...pick(rows[0].row, c.optional) };
      },

      async findDataset(datasetId) {
        const { rows } = await db.query(
          `SELECT to_jsonb(x) AS row FROM ${q(d.table)} x WHERE ${q(d.id)} = $1`, [datasetId]);
        if (!rows[0]) return null;
        const { row } = rows[0];
        return { datasetId, status: row[d.status], ...pick(row, d.optional) };
      },

      async findAccountResults(datasetId) {
        const { rows } = await db.query(
          `SELECT to_jsonb(x) AS row FROM ${q(r.table)} x WHERE ${q(r.datasetId)} = $1`,
          [datasetId]);
        return rows.map(({ row }) => ({
          accountId: row[r.accountId],
          riskScore: Number(row[r.score]),
          riskLevel: row[r.level],
          ...pick(row, r.optional),
        }));
      },

      async findTransactions(datasetId) {
        const { rows } = await db.query(
          `SELECT ${q(t.id)} AS transaction_id, ${q(t.from)} AS from_account,
                  ${q(t.to)} AS to_account, ${q(t.amount)} AS amount,
                  ${ist(q(t.time))} AS "timestamp"
             FROM ${q(t.table)} WHERE ${q(t.datasetId)} = $1
            ORDER BY ${q(t.time)}, ${q(t.id)}`, [datasetId]);
        return rows.map((row) => ({ ...row, amount: Number(row.amount) }));
      },

      async findHistory(caseId) {
        const { rows } = await db.query(
          `SELECT action, investigator_id AS "by", ${ist('created_at')} AS "at", remark
             FROM case_history WHERE case_id = $1 ORDER BY history_id`, [caseId]);
        return rows;
      },
    };
  }

  return {
    /** All reads see one consistent, read-only snapshot of the database. */
    async snapshot(work) {
      const client = await pool.connect();
      let broken;
      try {
        await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
        const result = await work(reader(client));
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch((e) => { broken = e; });
        throw err;
      } finally {
        client.release(broken);
      }
    },
  };
}

module.exports = { createReportRepository, SCHEMA };
