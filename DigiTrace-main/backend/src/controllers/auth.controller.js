import * as service from '../services/auth.js';
import { checkLogin, checkRegistration } from '../validators/auth.js';

// Responses use the API Contract shapes, not the success wrapper.
export const register = (db) => async (req, res) => {
  res.status(201).json(await service.register(db, checkRegistration(req.body)));
};

export const login = (db, config) => async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await service.login(db, config, checkLogin(req.body)));
};
