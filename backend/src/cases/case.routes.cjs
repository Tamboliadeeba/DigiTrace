'use strict';
const express = require('express');
const { HttpError } = require('./errors.cjs');
const validate = require('./case.validation.cjs');

/**
 * authenticate / requireInvestigator: pass YOUR existing JWT and role middleware.
 * Mount at /api/cases. There is deliberately no route that edits or deletes history.
 */
function createCaseRouter({ service, authenticate, requireInvestigator, logger = console }) {
  if (!service || !authenticate || !requireInvestigator) {
    throw new Error('service, authenticate and requireInvestigator are required');
  }
  const router = express.Router();
  const guard = [authenticate, requireInvestigator];
  const json = express.json({ limit: '32kb' });

  const handle = (work) => async (req, res, next) => {
    try {
      await work(req, res);
    } catch (err) {
      next(err);
    }
  };

  router.post('/', guard, json, handle(async (req, res) => {
    const body = validate.object(req.body);
    res.status(201).json(await service.createCase({
      user: req.user,
      complaintId: validate.id(body.complaintId, 'complaintId'),
      datasetId: validate.id(body.datasetId, 'datasetId'),
    }));
  }));

  router.get('/', guard, handle(async (req, res) => {
    const { status } = req.query;
    res.json(await service.listCases({
      user: req.user,
      status: status === undefined || status === '' ? undefined : validate.status(status),
    }));
  }));

  router.get('/:caseId', guard, handle(async (req, res) => {
    res.json(await service.getCase({
      user: req.user, caseId: validate.id(req.params.caseId, 'caseId'),
    }));
  }));

  router.patch('/:caseId', guard, json, handle(async (req, res) => {
    const body = validate.object(req.body);
    res.json(await service.updateCase({
      user: req.user,
      caseId: validate.id(req.params.caseId, 'caseId'),
      status: validate.status(body.status),
      remark: validate.remark(body.remark),
    }));
  }));

  // eslint-disable-next-line no-unused-vars
  router.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Body must be valid JSON' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(400).json({ error: 'Request body is too large' });
    }
    logger.error('Case request failed:', err); // details stay in server logs
    return res.status(500).json({ error: 'Something went wrong while handling the case' });
  });

  return router;
}

module.exports = { createCaseRouter };
