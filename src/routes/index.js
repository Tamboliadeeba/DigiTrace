import { Router } from 'express';
import { healthRoutes } from './health.routes.js';
import { authRoutes } from './auth.routes.js';
import { complaintRoutes } from './complaint.routes.js';
import { investigatorRoutes } from './investigator.routes.js';

// Register each new feature router here.
export function apiRoutes(config, db) {
  const router = Router();
  router.use(healthRoutes(config));
  router.use('/auth', authRoutes(config, db));
  router.use('/complaints', complaintRoutes(config, db));
  router.use('/investigator', investigatorRoutes(config, db));
  return router;
}
