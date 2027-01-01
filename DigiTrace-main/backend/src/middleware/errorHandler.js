import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/response.js';

// Body-parser failures, keyed by the "type" Express gives them.
const PARSE_ERRORS = {
  'entity.parse.failed': [400, 'INVALID_JSON', 'Request body is not valid JSON'],
  'entity.too.large': [413, 'PAYLOAD_TOO_LARGE', 'Request body is too large'],
};

// Express recognises an error handler by its four arguments.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof AppError) return sendError(res, { status: err.status, code: err.code, message: err.message });
  if (PARSE_ERRORS[err.type]) {
    const [status, code, message] = PARSE_ERRORS[err.type];
    return sendError(res, { status, code, message });
  }
  if (err.status >= 400 && err.status < 500) return sendError(res, { status: err.status, code: 'BAD_REQUEST', message: 'Invalid request' });

  console.error(err); // details stay in the server log
  return sendError(res, { message: 'Something went wrong on the server' });
}
