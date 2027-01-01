import { extname } from 'node:path';
import { AppError } from '../utils/AppError.js';

const invalid = (message) => new AppError(400, 'VALIDATION_ERROR', message);

// What each type must start with, and which file extensions may carry it.
const TYPES = [
  { mime: 'application/pdf', ext: 'pdf', names: ['.pdf'], magic: Buffer.from('%PDF-') },
  { mime: 'image/png', ext: 'png', names: ['.png'], magic: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { mime: 'image/jpeg', ext: 'jpg', names: ['.jpg', '.jpeg'], magic: Buffer.from([0xff, 0xd8, 0xff]) },
];

// For display only. The file on disk gets a generated name.
export function displayName(original) {
  const name = String(original ?? '').split(/[/\\]/).pop().replace(/[\p{Cc}\p{Cf}<>:"|?*]/gu, '').trim();
  const ext = extname(name);
  return name.length <= 255 ? name : name.slice(0, 255 - ext.length) + ext;
}

export function checkEvidence(file, body, allowedTypes) {
  if (!file) throw invalid('Choose a file to upload (form field "file").');
  if (!file.size) throw invalid('The file is empty.');
  const fileName = displayName(file.originalname);
  const type = TYPES.find((t) => t.names.includes(extname(fileName).toLowerCase()));
  if (!type || !allowedTypes.includes(type.mime)) throw invalid('Only PDF, PNG or JPG files are allowed.');
  // The name and the browser's type can be faked, so the content must agree too.
  if (!file.buffer.subarray(0, type.magic.length).equals(type.magic) || ![type.mime, 'application/octet-stream'].includes(file.mimetype)) {
    throw invalid('The file content does not match its type.');
  }
  const description = typeof body?.description === 'string' ? body.description.replaceAll('\u0000', '').trim() : '';
  if (description.length > 1000) throw invalid('Description can be up to 1000 characters.');
  return { fileName, mime: type.mime, ext: type.ext, description: description || null };
}
