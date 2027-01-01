import { join } from 'node:path';
import { AppError } from '../utils/AppError.js';
import { KEY } from '../storage/localStorage.js';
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

// Sends one evidence file of a complaint as a download.
export const evidenceFile = (config, db) => async (req, res) => {
  const { complaintId, evidenceId } = req.params;
  const file = (await db.query(
    `SELECT e.storage_key AS key, e.original_name AS name FROM evidence e JOIN complaints c ON c.id = e.complaint_id
     WHERE c.complaint_id = $1 AND e.evidence_id = $2 AND e.deleted_at IS NULL`, [complaintId, evidenceId])).rows[0];
  if (!file || !KEY.test(file.key)) throw new AppError(404, 'NOT_FOUND', 'Evidence not found.');
  res.set('Cache-Control', 'no-store');
  await new Promise((resolve, reject) => res.download(join(config.evidenceDir, file.key), file.name,
    (err) => (err ? reject(new AppError(404, 'NOT_FOUND', 'The evidence file is missing.')) : resolve())));
};
