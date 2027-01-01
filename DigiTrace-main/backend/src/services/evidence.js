import { randomBytes } from 'node:crypto';
import { complaintNotFound } from '../middleware/evidenceUpload.js';
import { findEvidence, insertEvidence, lockOwnComplaint, markDeleted } from '../repositories/evidence.js';
import { AppError } from '../utils/AppError.js';

export async function addEvidence(db, storage, { complaintId, userId, file, buffer }) {
  const storageKey = `${randomBytes(16).toString('hex')}.${file.ext}`;
  await storage.save(storageKey, buffer);
  try {
    const saved = await insertEvidence(db, { ...file, complaintId, userId, storageKey, size: buffer.length, content: buffer });
    if (!saved) throw complaintNotFound();
    return saved;
  } catch (err) {
    await storage.remove(storageKey).catch(() => console.error(`Orphaned evidence file: ${storageKey}`));
    throw err;
  }
}

// Why evidence can no longer be deleted, or null while it still can.
// The delete request and the complaint details both use this one rule.
export function deletionLock({ status, hasCase }) {
  const kept = 'so its evidence is kept as a record and cannot be deleted.';
  if (status === 'RESOLVED') return `This complaint is resolved, ${kept}`;
  if (status === 'REJECTED') return `This complaint was rejected, ${kept}`;
  if (status === 'UNDER_REVIEW') return `This complaint is under review, ${kept}`;
  if (hasCase) return `An investigation case is open for this complaint, ${kept}`;
  return null;
}

// The database is updated first, so a record never points to a missing file.
export async function deleteEvidence(db, storage, { complaintId, userId, evidenceId }) {
  const client = await db.connect();
  let evidence;
  try {
    await client.query('BEGIN');
    const complaint = await lockOwnComplaint(client, complaintId, userId);
    if (!complaint) throw complaintNotFound();
    evidence = await findEvidence(client, complaint, evidenceId);
    if (!evidence) throw new AppError(404, 'NOT_FOUND', 'Evidence not found.');
    const lock = deletionLock(complaint);
    if (lock) throw new AppError(409, 'EVIDENCE_LOCKED', lock);
    await markDeleted(client, complaint, evidence, evidenceId);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  // If this fails, "npm run cleanup:evidence" removes the file later.
  await storage.remove(evidence.storage_key).catch(() => console.error(`Evidence file not removed: ${evidence.storage_key}`));
  return { deleted: true };
}
