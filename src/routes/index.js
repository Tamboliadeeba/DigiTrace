import { Router } from 'express';
import { healthRoutes } from './health.routes.js';

// Register each new feature router here.
export function apiRoutes(config) {
  const router = Router();
  router.use(healthRoutes(config));
  return router;
}
