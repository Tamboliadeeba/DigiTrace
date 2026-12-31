import * as service from '../services/investigator.js';
import { checkReview, checkStatusFilter } from '../validators/investigator.js';

// Responses use the API Contract shapes, not the success wrapper.
export const list = (db) => async (req, res) => {
  const status = checkStatusFilter(req.query.status);
  res.set('Cache-Control', 'no-store').json(await service.reviewQueue(db, status));
};

export const review = (db) => async (req, res) => {
  const input = checkReview(req.body);
  res.json(await service.reviewComplaint(db, req.user.id, req.params.complaintId, input));
};
