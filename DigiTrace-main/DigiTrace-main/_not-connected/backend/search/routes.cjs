const { search, describeFilters, checkConfig } = require('./service.cjs');
const { createExport } = require('./export.cjs');

// audit(event) records export activity. If it throws, the file is NOT sent.
function handlers({ pool, config, audit, logger = console }) {
  checkConfig(config);
  if (!audit) throw new Error('search: an audit function is required');
  const fail = (res, err) => {
    if (!err.status) logger.error('search/export failed', err.code || err.name);
    return res.status(err.status || 500).json({ success: false, error: err.status ? err.message : 'Internal server error' });
  };
  return {
    search: async (req, res) => {
      try { return res.status(200).json({ success: true, data: await search(pool, config, req.query, req.user?.id) }); } catch (err) { return fail(res, err); }
    },
    filters: (req, res) => res.status(200).json({ success: true, data: describeFilters(config) }),
    export: async (req, res) => {
      const event = { actorId: req.user?.id, actorRole: req.user?.role, resourceType: 'export', requestId: req.id };
      const meta = { recordType: String(req.body?.type).slice(0, 20), format: String(req.body?.format).slice(0, 5) };
      try {
        const file = await createExport(pool, config, req.body, req.user?.id);
        await audit({ ...event, action: 'export.completed', eventStatus: 'success', metadata: { ...meta, count: file.count } });
        res.setHeader('Content-Type', file.contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
        res.setHeader('Cache-Control', 'no-store');
        return res.status(200).send(file.content);
      } catch (err) {
        try { await audit({ ...event, action: 'export.failed', eventStatus: 'failure', metadata: meta }); } catch { logger.error('export audit failed'); }
        return fail(res, err);
      }
    },
  };
}

// guards = [your authentication, investigator role check, rate limit]
function createSearchRouter({ express, guards, ...options }) {
  if (!guards?.length) throw new Error('search routes require auth guards');
  const router = express.Router();
  const h = handlers(options);
  router.get('/search', ...guards, h.search);
  router.get('/search/filters', ...guards, h.filters);
  router.post('/export', ...guards, express.json({ limit: '50kb' }), h.export);
  return router;
}

module.exports = { handlers, createSearchRouter };
