import { sendError } from '../utils/response.js';

export const notFound = (req, res) => sendError(res, { status: 404, code: 'NOT_FOUND', message: 'Route not found' });
