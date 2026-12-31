const { getDashboardAnalytics, checkConfig } = require('./service.cjs');

function intParam(value, fallback, max) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= max ? n : null;
}

// Adapt the two error bodies below to your existing error format.
function analyticsHandler({ pool, config, logger = console }) {
  checkConfig(config);
  return async (req, res) => {
    const days = intParam(req.query.days, 30, 365);
    const limit = intParam(req.query.limit, 10, 50);
    if (days === null || limit === null) {
      return res.status(400).json({ error: 'days must be 1-365 and limit 1-50' });
    }
    try {
      return res.status(200).json(await getDashboardAnalytics(pool, config, { userId: req.user?.id, days, limit }));
    } catch (err) {
      logger.error('dashboard analytics failed', err);
      return res.status(500).json({ error: 'Unable to load dashboard analytics' });
    }
  };
}

// authenticate (401) and requireInvestigator (403) are YOUR existing middleware.
function createAnalyticsRouter({ express, pool, config, authenticate, requireInvestigator, logger }) {
  if (!authenticate || !requireInvestigator) throw new Error('analytics: auth middleware is required');
  const router = express.Router();
  router.get('/analytics', authenticate, requireInvestigator, analyticsHandler({ pool, config, logger }));
  return router;
}

module.exports = { createAnalyticsRouter, analyticsHandler };
