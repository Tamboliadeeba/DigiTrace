const { recordSafe, fromRequest, EVENTS } = require('./service.cjs');

const statusFor = (code) => (code === 401 || code === 403 ? 'BLOCKED' : code >= 400 ? 'FAILED' : 'SUCCESS');

// Runs once when the response ends, including aborted requests.
function onEnd(res, fn) {
  let done = false;
  const run = (aborted) => { if (!done) { done = true; fn(aborted); } };
  res.once('finish', () => run(false));
  res.once('close', () => run(!res.writableFinished));
}

// Add to an existing route, BEFORE authentication so blocked attempts are captured:
//   router.post('/cases', auditRoute(pool, 'case.created', { resourceType: 'case' }), authenticate, handler)
function auditRoute(pool, action, { resourceType, resourceId = (req) => req.params?.id, actor, metadata, log } = {}) {
  if (!Object.hasOwn(EVENTS, action)) throw new Error(`unknown audit action: ${action}`);
  return (req, res, next) => {
    req.auditRoute = true;
    onEnd(res, (aborted) => {
      if (req.audited) return; // already recorded by withAudit
      recordSafe(pool, {
        ...fromRequest(req), ...actor?.(req, res), action, resourceType, resourceId: resourceId(req, res),
        status: aborted ? 'FAILED' : statusFor(res.statusCode),
        metadata: { method: req.method, httpStatus: res.statusCode, ...metadata?.(req, res) },
      }, log);
    });
    next();
  };
}

// Global, mounted once before all routes. Records 401, 403 and 5xx on routes without auditRoute.
function auditFailures(pool, { log } = {}) {
  return (req, res, next) => {
    onEnd(res, () => {
      if (req.audited || req.auditRoute) return;
      const code = res.statusCode;
      const action = code === 401 ? 'auth.jwt_failed' : code === 403 ? 'auth.access_denied' : code >= 500 ? 'system.api_error' : null;
      if (!action) return;
      recordSafe(pool, { ...fromRequest(req), action, status: statusFor(code),
        metadata: { method: req.method, path: String(req.originalUrl || req.url).split('?')[0], httpStatus: code } }, log);
    });
    next();
  };
}

// For jobs and startup code. Database outages can only reach stderr.
const systemEvent = (pool, action, metadata, status = 'FAILED') => recordSafe(pool, { action, status, metadata, investigatorName: 'system' });

module.exports = { auditRoute, auditFailures, systemEvent };
