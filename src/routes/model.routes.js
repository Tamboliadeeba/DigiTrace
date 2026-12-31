import { Router } from 'express';
import { metrics } from '../controllers/model.controller.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

export function modelRoutes(config, db) {
  const router = Router();
  router.get('/metrics', requireAuth(config), requireRole('investigator'), metrics(db));
  return router;
}
