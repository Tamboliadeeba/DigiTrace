import { unlink } from 'node:fs/promises';
import { startAnalysis } from '../services/analysis.js';
import * as service from '../services/datasets.js';
import { AppError } from '../utils/AppError.js';
import { displayName } from '../validators/evidence.js';

export const upload = (db, storage) => async (req, res) => {
  if (!req.file) throw new AppError(400, 'VALIDATION_ERROR', 'Choose a CSV file to upload (form field "file").');
  try {
    res.status(201).json(await service.addDataset(db, storage, {
      investigatorId: req.user.id, tempPath: req.file.path, fileName: displayName(req.file.originalname),
    }));
  } finally {
    // Already moved after a successful upload.
    await unlink(req.file.path).catch((err) => { if (err.code !== 'ENOENT') console.error(err); });
  }
};

export const analyze = (db, config) => async (req, res) => {
  res.status(202).json(await startAnalysis(db, config, { investigatorId: req.user.id, datasetId: req.params.datasetId }));
};

export const details = (db) => async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await service.datasetDetails(db, req.params.datasetId));
};
