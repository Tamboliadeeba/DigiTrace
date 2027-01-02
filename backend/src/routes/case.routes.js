import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { moneyTrail } from '../services/moneyTrail.js';
import { caseDetails, caseReport, caseReportPreview, createCase, datasetTransactions, listCases, matchComplaint, saveReport, updateCase } from '../services/cases.js';

export function caseRoutes(config, db) {
  const router = Router();
  router.use(requireAuth(config), requireRole('investigator'));
  router.get('/', async (req, res) => { res.json(await listCases(db)); });
  router.post('/', async (req, res) => { res.status(201).json(await createCase(db, req.user.id, req.body)); });
  // Before /:caseId, so "match" is not read as a case ID.
  router.get('/match', async (req, res) => { res.json(await matchComplaint(db, req.query.complaintId)); });
  router.get('/transactions', async (req, res) => { res.json(await datasetTransactions(db, req.query.datasetId, req.query.q)); });
  router.get('/:caseId', async (req, res) => { res.json(await caseDetails(db, req.params.caseId)); });
  router.get('/:caseId/trail', async (req, res) => { res.json(await moneyTrail(db, await caseDetails(db, req.params.caseId))); });
  router.patch('/:caseId', async (req, res) => { res.json(await updateCase(db, req.user.id, req.params.caseId, req.body)); });
  router.get('/:caseId/report/preview', async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await caseReportPreview(db, req.params.caseId));
  });
  router.patch('/:caseId/report', async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await saveReport(db, req.user.id, req.params.caseId, req.body));
  });
  router.get('/:caseId/report', async (req, res) => {
    const pdf = await caseReport(db, req.user.id, req.params.caseId);
    // A failed notification must not block the download.
    await db.query(
      `INSERT INTO notifications (investigator_id, title, message, type, dedupe_key)
       SELECT id, 'Report generated', $2::text, 'REPORT', 'REPORT:' || $3::text FROM investigators WHERE investigator_id = $1
       ON CONFLICT (investigator_id, dedupe_key) DO UPDATE SET occurrences = notifications.occurrences + 1,
         last_occurred_at = now(), is_read = false, read_at = NULL`,
      [req.user.id, `Report for ${req.params.caseId} has been generated`, req.params.caseId]).catch((e) => console.error(e.message));
    res.set({
      'Content-Type': 'application/pdf', 'Cache-Control': 'no-store',
      'Content-Disposition': `attachment; filename="DigiTrace_${req.params.caseId}_Report.pdf"`,
    }).send(pdf);
  });
  return router;
}
