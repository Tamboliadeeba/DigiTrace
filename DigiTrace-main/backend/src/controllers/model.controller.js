import { latestModel } from '../repositories/riskResults.js';

const NONE = { version: null, precision: null, recall: null, lastTrainedAt: null, evaluationData: null };

export const metrics = (db) => async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await latestModel(db) ?? NONE);
};
