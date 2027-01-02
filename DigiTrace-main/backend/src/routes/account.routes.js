import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import * as service from '../services/account.js';

export function accountRoutes(config, db) {
  const router = Router();
  const auth = requireAuth(config);
  const limit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
  router.get('/dashboard', auth, async (req, res) => { res.json(await service.dashboard(db, req.user)); });
  router.get('/notifications', auth, async (req, res) => { res.json(await service.notifications(db, req.user)); });
  router.patch('/notifications/:id', auth, async (req, res) => { res.json(await service.markRead(db, req.user, req.params.id)); });
  router.get('/me', auth, async (req, res) => { res.json(await service.profile(db, req.user)); });
  router.patch('/me', auth, async (req, res) => { res.json(await service.saveProfile(db, req.user, req.body)); });
  const own = [auth, requireRole('investigator')];
  router.get('/me/settings', ...own, async (req, res) => { res.json(await service.settings(db, req.user)); });
  router.put('/me/settings', ...own, async (req, res) => { res.json(await service.saveSettings(db, req.user, req.body)); });
  router.delete('/me/settings', ...own, async (req, res) => { res.json(await service.resetSettings(db, req.user)); });
  router.post('/me/password', limit, auth, async (req, res) => { res.json(await service.changePassword(db, req.user, req.body)); });
  router.post('/support', auth, async (req, res) => { res.status(201).json(await service.createSupportRequest(db, req.user, req.body)); });
  return router;
}
