import { Router } from 'express';
import { list, review } from '../controllers/investigator.controller.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

export function investigatorRoutes(config, db) {
  const router = Router();
  const investigator = [requireAuth(config), requireRole('investigator')];
  router.get('/complaints', ...investigator, list(db));
  router.patch('/complaints/:complaintId', ...investigator, review(db));
  return router;
}
