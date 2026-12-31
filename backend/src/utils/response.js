export function sendSuccess(res, { status = 200, message = 'Operation completed successfully', data = {} } = {}) {
  return res.status(status).json({ success: true, message, data });
}

export function sendError(res, { status = 500, message = 'An error occurred', code = 'INTERNAL_ERROR' } = {}) {
  return res.status(status).json({ success: false, message, error: message, code });
}
