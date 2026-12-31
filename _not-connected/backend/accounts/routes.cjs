const { createAccountService, accountRef } = require('./service.cjs');

// audit(event) is optional and records account detail views; its failure does not block the view.
function handlers({ pool, config, audit, logger = console }) {
  const service = createAccountService(pool, config);
  const wrap = (fn, after) => async (req, res) => {
    try {
      const data = await fn(req);
      if (after && audit) {
        try { await audit(after(req)); } catch (err) { logger.error('account audit failed', err.code || err.name); }
      }
      return res.status(200).json({ success: true, data });
    } catch (err) {
      if (!err.status) logger.error('account intelligence failed', err.code || err.name);
      return res.status(err.status || 500).json({ success: false, error: err.status ? err.message : 'Internal server error' });
    }
  };
  const forAccount = (name, after) => wrap((req) => service[name](req.user, req.params.accountId, req.query), after);
  const viewed = (req) => ({ action: 'account.viewed', investigatorId: req.user.id, investigatorName: req.user.name, ip: req.ip, requestId: req.id,
    resourceType: 'account', resourceId: accountRef(req.query.datasetId, req.params.accountId) });
  return {
    statistics: wrap((req) => service.statistics(req.user, req.query)),
    list: wrap((req) => service.list(req.user, req.query)),
    overview: forAccount('overview', viewed),
    transactions: forAccount('transactions'),
    relationships: forAccount('relationships'),
    risk: forAccount('risk'),
    history: forAccount('history'),
  };
}

// guards = [your authentication, investigator role check]
function createAccountRouter({ express, guards, ...options }) {
  if (!guards?.length) throw new Error('account routes require auth guards');
  const router = express.Router();
  const h = handlers(options);
  router.get('/', ...guards, h.list);
  router.get('/statistics', ...guards, h.statistics); // must be before /:accountId
  router.get('/:accountId', ...guards, h.overview);
  router.get('/:accountId/transactions', ...guards, h.transactions);
  router.get('/:accountId/relationships', ...guards, h.relationships);
  router.get('/:accountId/risk-assessment', ...guards, h.risk);
  router.get('/:accountId/investigation-history', ...guards, h.history);
  return router;
}

module.exports = { handlers, createAccountRouter };
