import { Router } from 'express';
import { analyze, details, upload } from '../controllers/dataset.controller.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { readDatasetUpload } from '../middleware/datasetUpload.js';
import { localStorage } from '../storage/localStorage.js';

export function datasetRoutes(config, db) {
  const router = Router();
  const investigator = [requireAuth(config), requireRole('investigator')];
  // Login and role are checked before the upload is read.
  router.post('/', ...investigator, readDatasetUpload(config), upload(db, localStorage(config.datasetDir)));
  router.post('/:datasetId/analyze', ...investigator, analyze(db, config));
  router.get('/:datasetId', ...investigator, details(db));
  return router;
}
