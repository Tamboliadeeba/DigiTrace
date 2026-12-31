import { Router } from 'express';
import { create, details, list } from '../controllers/complaint.controller.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

export function complaintRoutes(config, db) {
  const router = Router();
  const auth = requireAuth(config);
  router.post('/', auth, requireRole('user'), create(db));
  router.get('/', auth, requireRole('user'), list(db));
  router.get('/:complaintId', auth, requireRole('user', 'investigator'), details(db));
  return router;
}
