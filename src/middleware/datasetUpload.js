import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const unsupported = () => new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'Only CSV files are allowed.');
// Browsers and operating systems label CSV files in different ways. The content is checked as well.
const TYPES = ['text/csv', 'application/csv', 'text/plain', 'application/vnd.ms-excel', 'application/octet-stream'];

// Streams one file to a temporary folder, so large files are not held in memory.
export function readDatasetUpload(config) {
  const tempDir = join(config.datasetDir, 'tmp');
  const parse = multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        try {
          mkdirSync(tempDir, { recursive: true, mode: 0o700 });
          cb(null, tempDir);
        } catch (err) { cb(err); }
      },
    }),
    defParamCharset: 'utf8',
    limits: { fileSize: config.maxDatasetBytes, files: 1, fields: 0, parts: 2 },
    fileFilter: (req, file, cb) => (/\.csv$/i.test(file.originalname) && TYPES.includes(file.mimetype) ? cb(null, true) : cb(unsupported())),
  }).single('file');

  return (req, res, next) => {
    if (!req.is('multipart/form-data')) throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'Send the file as multipart/form-data.');
    parse(req, res, (err) => {
      if (!err) return next();
      if (err instanceof AppError) return next(err);
      if (err.code === 'LIMIT_FILE_SIZE') return next(new AppError(413, 'FILE_TOO_LARGE', 'The file is too large.'));
      // A full or unwritable disk is a server fault, not a bad request.
      if (err.syscall) return next(Object.assign(err, { status: 500 }));
      return next(new AppError(400, 'INVALID_UPLOAD', 'The upload could not be read. Send one file in the "file" field.'));
    });
  };
}
