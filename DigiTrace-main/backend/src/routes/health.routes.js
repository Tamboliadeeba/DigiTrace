import { Router } from 'express';
import { getHealth } from '../controllers/health.controller.js';

export function healthRoutes(config) {
  const router = Router();
  router.get('/health', getHealth(config)); // public
  return router;
}
