import multer from 'multer';
import { ownsComplaint } from '../repositories/evidence.js';
import { AppError } from '../utils/AppError.js';

export const complaintNotFound = () => new AppError(404, 'NOT_FOUND', 'Complaint not found.');

export const requireOwnComplaint = (db) => async (req, res, next) => {
  if (!await ownsComplaint(db, req.params.complaintId, req.user.id)) throw complaintNotFound();
  next();
};

// Reads one file into memory (at most a few MB), so nothing reaches the disk before it is checked.
export function readUpload(config) {
  const parse = multer({
    storage: multer.memoryStorage(),
    defParamCharset: 'utf8',
    limits: { fileSize: config.maxEvidenceBytes, files: 1, fields: 1, parts: 3, fieldSize: 8 * 1024 },
  }).single('file');

  return (req, res, next) => {
    if (!req.is('multipart/form-data')) throw new AppError(400, 'VALIDATION_ERROR', 'Send the file as multipart/form-data.');
    parse(req, res, (err) => {
      if (!err) return next();
      if (err.code === 'LIMIT_FILE_SIZE') return next(new AppError(413, 'FILE_TOO_LARGE', 'The file is too large.'));
      return next(new AppError(400, 'INVALID_UPLOAD', 'The upload could not be read. Send one file in the "file" field.'));
    });
  };
}
