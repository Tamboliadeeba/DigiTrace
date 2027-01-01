import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { caseDetails, caseReport, caseReportPreview, createCase, listCases, saveReport, updateCase } from '../services/cases.js';

export function caseRoutes(config, db) {
  const router = Router();
  router.use(requireAuth(config), requireRole('investigator'));
  router.get('/', async (req, res) => { res.json(await listCases(db)); });
  router.post('/', async (req, res) => { res.status(201).json(await createCase(db, req.user.id, req.body)); });
  router.get('/:caseId', async (req, res) => { res.json(await caseDetails(db, req.params.caseId)); });
  router.patch('/:caseId', async (req, res) => { res.json(await updateCase(db, req.user.id, req.params.caseId, req.body)); });
  router.get('/:caseId/report/preview', async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await caseReportPreview(db, req.params.caseId));
  });
  router.patch('/:caseId/report', async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await saveReport(db, req.user.id, req.params.caseId, req.body));
  });
  router.get('/:caseId/report', async (req, res) => {
    const pdf = await caseReport(db, req.user.id, req.params.caseId);
    res.set({
      'Content-Type': 'application/pdf', 'Cache-Control': 'no-store',
      'Content-Disposition': `attachment; filename="DigiTrace_${req.params.caseId}_Report.pdf"`,
    }).send(pdf);
  });
  return router;
}
