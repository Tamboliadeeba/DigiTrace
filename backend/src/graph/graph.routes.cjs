'use strict';
const express = require('express');
const { HttpError } = require('./errors.cjs');
const { parseFilters } = require('./graph.filters.cjs');

const DATASET_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * authenticate / requireInvestigator: pass YOUR existing JWT and role middleware.
 */
function createGraphRouter({ service, authenticate, requireInvestigator, logger = console }) {
  if (!service || !authenticate || !requireInvestigator) {
    throw new Error('service, authenticate and requireInvestigator are required');
  }
  const router = express.Router();

  router.get('/:datasetId/graph', authenticate, requireInvestigator, async (req, res) => {
    try {
      const { datasetId } = req.params;
      if (!DATASET_ID.test(datasetId)) throw new HttpError(400, 'Invalid datasetId');
      const filters = parseFilters(req.query);
      res.json(await service.getGraph({ datasetId, user: req.user, filters }));
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      logger.error('Graph request failed:', err); // details stay in server logs
      res.status(500).json({ error: 'Could not generate the network graph' });
    }
  });

  return router;
}

module.exports = { createGraphRouter };
