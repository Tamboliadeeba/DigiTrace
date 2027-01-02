import { readFile } from 'node:fs/promises';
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
    `SELECT e.id, e.storage_key AS key, e.original_name AS name, e.mime_type AS mime, e.content
     FROM evidence e JOIN complaints c ON c.id = e.complaint_id
     WHERE c.complaint_id = $1 AND e.evidence_id = $2 AND e.deleted_at IS NULL`, [complaintId, evidenceId])).rows[0];
  if (!file) throw new AppError(404, 'NOT_FOUND', 'Evidence not found.');
  let { content } = file;
  if (!content) {
    // Uploaded before files were kept in the database: read the disk once and keep a copy.
    content = KEY.test(file.key) && await readFile(join(config.evidenceDir, file.key)).catch((err) => {
      if (err.code === 'ENOENT') return null;
      throw err;
    });
    if (!content) {
      throw new AppError(404, 'FILE_LOST', 'This file is no longer on the server. Ask the complainant to upload it again.');
    }
    await db.query('UPDATE evidence SET content = $2 WHERE id = $1 AND deleted_at IS NULL', [file.id, content]);
  }
  res.set('Cache-Control', 'no-store').attachment(file.name).type(file.mime).send(content);
};
