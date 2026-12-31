import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, register } from '../controllers/auth.controller.js';
import { sendError } from '../utils/response.js';

export function authRoutes(config, db) {
  const router = Router();
  // 10 failed logins per address in 15 minutes. Successful logins do not count.
  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (req, res) => sendError(res, { status: 429, code: 'TOO_MANY_ATTEMPTS', message: 'Too many login attempts. Try again in 15 minutes.' }),
  });
  router.post('/register', register(db));
  router.post('/login', loginLimit, login(db, config));
  return router;
}
