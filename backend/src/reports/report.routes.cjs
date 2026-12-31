'use strict';
const express = require('express');
const { HttpError } = require('./errors.cjs');

const CASE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Mount at /api/cases, next to the Phase 11 router. */
function createReportRouter({ service, authenticate, requireInvestigator, logger = console }) {
  if (!service || !authenticate || !requireInvestigator) {
    throw new Error('service, authenticate and requireInvestigator are required');
  }
  const router = express.Router();

  router.get('/:caseId/report', authenticate, requireInvestigator, async (req, res) => {
    try {
      const { caseId } = req.params;
      if (!CASE_ID.test(caseId)) throw new HttpError(400, 'Invalid caseId');
      const { pdf, reportId, fileName } = await service.createReport({ user: req.user, caseId });
      logger.info?.(`Report ${reportId} generated for ${caseId}`);
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      // Lets a frontend on another origin read the file name.
      res.append('Access-Control-Expose-Headers', 'Content-Disposition');
      res.send(pdf);
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      logger.error('Report request failed:', err); // details stay in server logs
      res.status(500).json({ error: 'Could not generate the report' });
    }
  });

  return router;
}

module.exports = { createReportRouter };
