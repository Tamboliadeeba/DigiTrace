import { Router } from 'express';
import { healthRoutes } from './health.routes.js';
import { authRoutes } from './auth.routes.js';
import { complaintRoutes } from './complaint.routes.js';
import { investigatorRoutes } from './investigator.routes.js';
import { datasetRoutes } from './dataset.routes.js';
import { modelRoutes } from './model.routes.js';
import { caseRoutes } from './case.routes.js';
import { accountRoutes } from './account.routes.js';
import { signalRoutes } from './signal.routes.js';

// Register each new feature router here.
export function apiRoutes(config, db) {
  const router = Router();
  router.use(healthRoutes(config));
  router.use('/auth', authRoutes(config, db));
  router.use('/complaints', complaintRoutes(config, db));
  router.use('/investigator', investigatorRoutes(config, db));
  router.use('/datasets', datasetRoutes(config, db));
  router.use('/model', modelRoutes(config, db));
  router.use('/cases', caseRoutes(config, db));
  router.use(signalRoutes(config, db));
  router.use(accountRoutes(config, db));
  return router;
}
