'use strict';
// THE ONLY FILE THAT KNOWS YOUR DATABASE SCHEMA.
// The names below are ASSUMPTIONS. Compare them with your migrations and edit.
// All queries are read-only and scoped by dataset.

const SCHEMA = {
  datasets: { table: 'datasets', id: 'dataset_id', status: 'status' },
  transactions: {
    table: 'transactions', datasetId: 'dataset_id', id: 'transaction_id',
    from: 'from_account', to: 'to_account', amount: 'amount',
    time: 'timestamp', // must be TIMESTAMPTZ
  },
  results: {
    table: 'account_results', datasetId: 'dataset_id', accountId: 'account_id',
    score: 'risk_score', level: 'risk_level',
  },
};

const q = (name) => `"${name}"`;

function createGraphRepository(pool, schema = SCHEMA) {
  const { datasets: d, transactions: t, results: r } = schema;
  return {
    async findDataset(datasetId) {
      const { rows } = await pool.query(
        `SELECT ${q(d.id)} AS "datasetId", ${q(d.status)} AS status
           FROM ${q(d.table)} WHERE ${q(d.id)} = $1`,
        [datasetId],
      );
      return rows[0] || null;
    },

    async findAccountResults(datasetId) {
      const { rows } = await pool.query(
        `SELECT ${q(r.accountId)} AS "accountId", ${q(r.score)} AS "riskScore",
                ${q(r.level)} AS "riskLevel"
           FROM ${q(r.table)} WHERE ${q(r.datasetId)} = $1`,
        [datasetId],
      );
      return rows.map((row) => ({ ...row, riskScore: Number(row.riskScore) }));
    },

    async findTransactions(datasetId) {
      // Timestamps are returned as IST (+05:30), as in the API contract.
      const { rows } = await pool.query(
        `SELECT ${q(t.id)} AS transaction_id, ${q(t.from)} AS from_account,
                ${q(t.to)} AS to_account, ${q(t.amount)} AS amount,
                to_char(${q(t.time)} AT TIME ZONE 'Asia/Kolkata',
                        'YYYY-MM-DD"T"HH24:MI:SS"+05:30"') AS "timestamp"
           FROM ${q(t.table)} WHERE ${q(t.datasetId)} = $1
          ORDER BY ${q(t.time)}, ${q(t.id)}`,
        [datasetId],
      );
      return rows.map((row) => ({ ...row, amount: Number(row.amount) }));
    },
  };
}

module.exports = { createGraphRepository, SCHEMA };
