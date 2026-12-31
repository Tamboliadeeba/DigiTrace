import { Router } from 'express';
import { create, details, list } from '../controllers/complaint.controller.js';
import { remove, upload } from '../controllers/evidence.controller.js';
import { readUpload, requireOwnComplaint } from '../middleware/evidenceUpload.js';
import { localStorage } from '../storage/localStorage.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

export function complaintRoutes(config, db) {
  const router = Router();
  const auth = requireAuth(config);
  router.post('/', auth, requireRole('user'), create(db));
  router.get('/', auth, requireRole('user'), list(db));
  router.get('/:complaintId', auth, requireRole('user', 'investigator'), details(db));
  const storage = localStorage(config.evidenceDir);
  // Ownership is checked before the upload is read.
  router.post('/:complaintId/evidence', auth, requireRole('user'), requireOwnComplaint(db), readUpload(config), upload(db, storage, config));
  router.delete('/:complaintId/evidence/:evidenceId', auth, requireRole('user'), remove(db, storage));
  return router;
}
