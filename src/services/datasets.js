import { randomBytes } from 'node:crypto';
import { findDataset, insertAccounts, insertDataset, insertTransactions, logUpload } from '../repositories/datasets.js';
import { findInvestigatorKey } from '../repositories/investigator.js';
import { countFlagged } from '../repositories/riskResults.js';
import { AppError } from '../utils/AppError.js';
import { checkDataset, readTransactions } from '../validators/dataset.js';

const BATCH = 1000;

// Saves the dataset, its accounts, transactions, audit entry and file together, or none of them.
export async function addDataset(db, storage, { investigatorId, tempPath, fileName }) {
  const { rows, accounts } = await checkDataset(tempPath);
  const storageKey = `${randomBytes(16).toString('hex')}.csv`;
  const client = await db.connect();
  let stored = false;
  let committing = false;
  try {
    await client.query('BEGIN');
    const investigatorKey = await findInvestigatorKey(client, investigatorId);
    if (!investigatorKey) throw new AppError(401, 'INVALID_TOKEN', 'Please log in again.');
    const dataset = await insertDataset(client, {
      name: fileName.replace(/\.csv$/i, '').slice(0, 200) || 'dataset', fileName, storageKey, investigatorKey, rows,
    });

    const list = [...accounts];
    const ids = new Map();
    for (let i = 0; i < list.length; i += BATCH) {
      for (const a of await insertAccounts(client, dataset.id, list.slice(i, i + BATCH))) ids.set(a.account_ref, a.id);
    }
    // Second pass over the file, so the transactions are never all in memory.
    let batch = [];
    for await (const t of readTransactions(tempPath)) {
      batch.push(t);
      if (batch.length === BATCH) {
        await insertTransactions(client, dataset.id, batch, ids);
        batch = [];
      }
    }
    if (batch.length) await insertTransactions(client, dataset.id, batch, ids);
    await logUpload(client, investigatorKey, dataset.datasetId, rows);

    await storage.adopt(storageKey, tempPath);
    stored = true;
    committing = true;
    await client.query('COMMIT');
    return { datasetId: dataset.datasetId, rows };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    // If COMMIT itself failed the record may still exist, so the file is kept.
    if (stored && !committing) await storage.remove(storageKey).catch(() => {});
    if (committing) console.error(`Check dataset file after failed commit: ${storageKey}`);
    throw err;
  } finally {
    client.release();
  }
}

export async function datasetDetails(db, datasetId) {
  const dataset = /^DS\d{3,19}$/.test(datasetId) && await findDataset(db, datasetId);
  if (!dataset) throw new AppError(404, 'NOT_FOUND', 'Dataset not found.');
  const { errorMessage, summary, ...fields } = dataset;
  return {
    ...fields,
    // Null until a completed run has scores.
    flaggedAccounts: fields.status === 'COMPLETED' ? await countFlagged(db, datasetId) : null,
    ...(fields.status === 'COMPLETED' && summary && { summary }),
    ...(fields.status === 'FAILED' && { errorMessage }),
  };
}
