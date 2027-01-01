// Change these two if your table or owner column is named differently.
const TABLE = 'complaints';
const OWNER_COLUMN = 'user_id';

const ident = (name) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(name)) throw new Error(`Invalid column name: ${name}`);
  return name;
};

// scope: { column, value } limits the rows. null counts all rows.
async function countComplaints(db, scope) {
  const where = scope ? `WHERE ${ident(scope.column)} = $1` : '';
  const { rows: [row] } = await db.query(
    `SELECT
       COUNT(*) FILTER (WHERE status::text = 'SUBMITTED')::int    AS "submitted",
       COUNT(*) FILTER (WHERE status::text = 'UNDER_REVIEW')::int AS "underReview",
       COUNT(*) FILTER (WHERE status::text = 'RESOLVED')::int     AS "resolved",
       COUNT(*) FILTER (WHERE status::text = 'REJECTED')::int     AS "rejected"
     FROM ${TABLE} ${where}`,
    scope ? [scope.value] : []);
  return { totalComplaints: row.submitted + row.underReview + row.resolved + row.rejected, ...row };
}

// For the signed-in user. Take the id from the verified session, never from the request.
async function userComplaintStats(db, userId) {
  if (userId === undefined || userId === null || userId === '') throw new Error('Missing user id');
  return countComplaints(db, { column: OWNER_COLUMN, value: userId });
}

module.exports = { countComplaints, userComplaintStats };
