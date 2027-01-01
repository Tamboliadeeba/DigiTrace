import jwt from 'jsonwebtoken';
import { AppError } from '../utils/AppError.js';

// Puts { id, role } from a verified token on req.user.
export const requireAuth = (config) => (req, res, next) => {
  const [, token] = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '') ?? [];
  if (!token) throw new AppError(401, 'NOT_LOGGED_IN', 'Please log in.');
  let claims;
  try {
    claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch (err) {
    const expired = err.name === 'TokenExpiredError';
    throw new AppError(401, expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN', expired ? 'Your session has expired. Please log in again.' : 'Please log in again.');
  }
  if (!claims.sub || !claims.exp || !['user', 'investigator'].includes(claims.role)) throw new AppError(401, 'INVALID_TOKEN', 'Please log in again.');
  req.user = { id: claims.sub, role: claims.role };
  next();
};

// Use after requireAuth: router.get(path, requireAuth(config), requireRole('investigator'), handler)
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) throw new AppError(401, 'NOT_LOGGED_IN', 'Please log in.');
  if (!roles.includes(req.user.role)) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this.');
  next();
};
