# Complaint statistics fix

These are new files. Your existing dashboard needs the two small edits below.

## 1. Backend: in your user dashboard controller
Check `TABLE` and `OWNER_COLUMN` at the top of `stats.js`, then add:

    const { userComplaintStats } = require('../complaint-stats/stats'); // adjust path

    const stats = await userComplaintStats(pool, req.user.id);
    res.json({ ...existingData, ...stats });

Keep your existing authentication on the route. Remove the old complaint total query,
and make sure no old `totalComplaints` field overrides `stats`.
The file is CommonJS; with `"type": "module"`, rename it to `.cjs`.

## 2. Frontend: in your user dashboard component
    import ComplaintStats from './features/complaint-stats/ComplaintStats'; // adjust path

    <ComplaintStats stats={dashboardData} cardClassName="your-card-class" />

Replace the old complaint cards and chart with this. Fetch the dashboard data when the
page loads and again after a status change.

## Investigator dashboard
Nothing changes automatically. Where it shows complaint counts, keep its current access
check and rule: `countComplaints(pool, { column: 'your_assignee_column', value: req.user.id })`,
or `countComplaints(pool, null)` only if investigators may already see all complaints.

## Test
    TEST_DATABASE_URL=postgres://... node --test backend/complaint-stats/stats.test.js

The total is the sum of the four statuses. A row with any other or empty status is not counted.
