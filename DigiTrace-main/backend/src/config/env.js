import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// Always read backend/.env, whichever folder the command is run from.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

// The database accepts only these types, up to 5 MB.
const EVIDENCE_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
const MAX_BYTES = 5 * 1024 * 1024;
const ENVIRONMENTS = ['development', 'test', 'production'];

export function loadConfig(source = process.env) {
  const nodeEnv = source.NODE_ENV || 'development';
  if (!ENVIRONMENTS.includes(nodeEnv)) throw new Error(`NODE_ENV must be one of: ${ENVIRONMENTS.join(', ')}`);

  const port = Number(source.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a number from 1 to 65535');

  const frontendOrigins = (source.FRONTEND_URL || 'http://localhost:5173').split(',').map((value) => {
    let url;
    try { url = new URL(value.trim()); } catch { url = null; }
    if (!url || !['http:', 'https:'].includes(url.protocol)) throw new Error('FRONTEND_URL must contain http(s) addresses');
    return url.origin;
  });

  const apiPrefix = (source.API_PREFIX || '/api').replace(/\/+$/, '');
  if (!apiPrefix.startsWith('/')) throw new Error('API_PREFIX must start with "/"');

  const databaseUrl = source.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  const jwtSecret = source.JWT_SECRET || '';
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET is required and must be at least 32 characters');
  const jwtExpiresIn = source.JWT_EXPIRES_IN || '1d';
  if (!/^[1-9]\d*[smhd]$/.test(jwtExpiresIn)) throw new Error('JWT_EXPIRES_IN must look like 30m, 12h or 1d');

  // Uploaded evidence. A relative path is measured from the backend folder.
  const evidenceDir = resolve(fileURLToPath(new URL('../../', import.meta.url)), source.EVIDENCE_STORAGE_PATH || 'storage/evidence');
  const maxEvidenceBytes = Number(source.MAX_EVIDENCE_FILE_SIZE || MAX_BYTES);
  if (!Number.isInteger(maxEvidenceBytes) || maxEvidenceBytes < 1 || maxEvidenceBytes > MAX_BYTES) {
    throw new Error(`MAX_EVIDENCE_FILE_SIZE must be a number of bytes from 1 to ${MAX_BYTES}`);
  }
  const allowedEvidenceTypes = (source.ALLOWED_EVIDENCE_TYPES || EVIDENCE_TYPES.join(',')).split(',').map((type) => type.trim()).filter(Boolean);
  if (!allowedEvidenceTypes.length || !allowedEvidenceTypes.every((type) => EVIDENCE_TYPES.includes(type))) {
    throw new Error(`ALLOWED_EVIDENCE_TYPES can only contain: ${EVIDENCE_TYPES.join(', ')}`);
  }

  // Uploaded transaction datasets, kept apart from evidence.
  const datasetDir = resolve(fileURLToPath(new URL('../../', import.meta.url)), source.DATASET_STORAGE_PATH || 'storage/datasets');
  const maxDatasetBytes = Number(source.MAX_DATASET_FILE_SIZE || 10 * 1024 * 1024);
  if (!Number.isInteger(maxDatasetBytes) || maxDatasetBytes < 1 || maxDatasetBytes > 50 * 1024 * 1024) {
    throw new Error('MAX_DATASET_FILE_SIZE must be a number of bytes from 1 to 52428800');
  }

  // The Python analysis service. Optional, but both values go together.
  const analysisUrl = (source.PYTHON_SERVICE_URL || '').trim().replace(/\/+$/, '') || null;
  const analysisSecret = source.INTERNAL_SERVICE_SECRET || null;
  if (analysisUrl || analysisSecret) {
    if (!/^https?:\/\/\S+$/.test(analysisUrl ?? '')) throw new Error('PYTHON_SERVICE_URL must be an http(s) address');
    if ((analysisSecret ?? '').length < 32) throw new Error('INTERNAL_SERVICE_SECRET must be at least 32 characters');
  }
  const analysisTimeoutMs = Number(source.PYTHON_SERVICE_TIMEOUT_MS || 60000);
  if (!Number.isInteger(analysisTimeoutMs) || analysisTimeoutMs < 100 || analysisTimeoutMs > 300000) {
    throw new Error('PYTHON_SERVICE_TIMEOUT_MS must be from 100 to 300000');
  }

  // Investigator IDs allowed to edit fraud rules.
  const ruleAdmins = (source.RULE_ADMINS || '').split(',').map((v) => v.trim().toUpperCase()).filter(Boolean);

  return Object.freeze({
    ruleAdmins,
    analysisUrl, analysisSecret, analysisTimeoutMs,
    datasetDir, maxDatasetBytes,
    evidenceDir, maxEvidenceBytes, allowedEvidenceTypes,
    nodeEnv, port, frontendOrigins, apiPrefix,
    databaseUrl, jwtSecret, jwtExpiresIn,
  });
}
