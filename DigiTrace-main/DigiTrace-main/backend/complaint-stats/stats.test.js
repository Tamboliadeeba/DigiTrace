// TEST_DATABASE_URL=postgres://... node --test backend/complaint-stats/stats.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const { Client } = require('pg');
const { userComplaintStats } = require('./stats');

test('complaint counts', async () => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL');
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    // A temporary table hides any real "complaints" table for this connection only.
    await db.query('CREATE TEMP TABLE complaints (id SERIAL, user_id TEXT, status TEXT)');
    const zero = { totalComplaints: 0, submitted: 0, underReview: 0, resolved: 0, rejected: 0 };
    assert.deepStrictEqual(await userComplaintStats(db, 'alice'), zero);

    await db.query(`INSERT INTO complaints (user_id, status) VALUES
      ('alice','SUBMITTED'), ('alice','UNDER_REVIEW'), ('alice','RESOLVED'), ('alice','REJECTED'),
      ('bob','REJECTED')`);
    const one = { totalComplaints: 4, submitted: 1, underReview: 1, resolved: 1, rejected: 1 };
    assert.deepStrictEqual(await userComplaintStats(db, 'alice'), one);
    assert.deepStrictEqual(await userComplaintStats(db, 'alice'), one); // refresh
    assert.deepStrictEqual(await userComplaintStats(db, 'bob'), { ...zero, totalComplaints: 1, rejected: 1 });

    await db.query(`UPDATE complaints SET status='RESOLVED' WHERE user_id='alice' AND status='SUBMITTED'`);
    assert.deepStrictEqual(await userComplaintStats(db, 'alice'), { ...one, submitted: 0, resolved: 2 });
  } finally {
    await db.end();
  }
});
