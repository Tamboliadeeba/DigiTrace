import { Router } from 'express';
import { analyze, details, upload } from '../controllers/dataset.controller.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { readDatasetUpload } from '../middleware/datasetUpload.js';
import { localStorage } from '../storage/localStorage.js';
import { accountDetails, findDatasetRow, graph, listAccounts } from '../repositories/analysisViews.js';
import { analyseNetwork } from '../services/network.js';
import { accountResults } from '../repositories/accountResults.js';
import { datasetDetails } from '../services/datasets.js';

export function datasetRoutes(config, db) {
  const router = Router();
  const investigator = [requireAuth(config), requireRole('investigator')];
  // Login and role are checked before the upload is read.
  router.post('/', ...investigator, readDatasetUpload(config), upload(db, localStorage(config.datasetDir)));
  router.post('/:datasetId/analyze', ...investigator, analyze(db, config));
  router.get('/latest', ...investigator, async (req, res) => {
    res.json(await datasetDetails(db, (await findDatasetRow(db, 'latest')).datasetId));
  });
  router.get('/:datasetId', ...investigator, details(db));
  router.get('/:datasetId/accounts', ...investigator, async (req, res) => {
    const dataset = await findDatasetRow(db, req.params.datasetId);
    res.json({ accounts: await listAccounts(db, dataset.id, req.query.risk) });
  });
  router.get('/:datasetId/accounts/:accountId', ...investigator, async (req, res) => {
    const dataset = await findDatasetRow(db, req.params.datasetId);
    res.json(await accountDetails(db, dataset.id, req.params.accountId));
  });
  router.get('/:datasetId/results', ...investigator, async (req, res) => {
    const dataset = await findDatasetRow(db, req.params.datasetId);
    res.json({ accounts: await accountResults(db, dataset.id) });
  });
  router.get('/:datasetId/graph', ...investigator, async (req, res) => {
    const dataset = await findDatasetRow(db, req.params.datasetId);
    const data = await graph(db, dataset.id);
    // The network page asks for NetworkX results; other pages only need the records.
    if (req.query.analyse !== '1') return res.json(data);
    const accounts = await listAccounts(db, dataset.id);
    res.json({ ...data, network: await analyseNetwork(config, dataset.datasetId, data.edges, accounts) });
  });
  return router;
}
