import { createJob, finishJob, loadTransactions, lockDataset, logStart, runningJobs, saveResult } from '../repositories/analysis.js';
import { findInvestigatorKey } from '../repositories/investigator.js';
import { saveModelVersion, saveRiskResults, setJobModel } from '../repositories/riskResults.js';
import { AppError } from '../utils/AppError.js';
import { AnalysisError, requestAnalysis } from './analysisClient.js';
import { afterAnalysis, applyRules } from './signals.js';

async function inTransaction(db, work) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Records the job, then runs it in the background. The client polls the dataset for the outcome.
export async function startAnalysis(db, config, { investigatorId, datasetId }) {
  const notFound = new AppError(404, 'NOT_FOUND', 'Dataset not found.');
  if (!/^DS\d{3,19}$/.test(datasetId)) throw notFound;
  if (!config.analysisUrl) throw new AppError(503, 'ANALYSIS_UNAVAILABLE', 'The analysis service is not set up.');

  const job = await inTransaction(db, async (client) => {
    const investigatorKey = await findInvestigatorKey(client, investigatorId);
    if (!investigatorKey) throw new AppError(401, 'INVALID_TOKEN', 'Please log in again.');
    const dataset = await lockDataset(client, datasetId);
    if (!dataset) throw notFound;
    if (dataset.status === 'PROCESSING') throw new AppError(409, 'ALREADY_PROCESSING', 'This dataset is already being analysed.');
    const id = await createJob(client, dataset.id, investigatorKey);
    await logStart(client, investigatorKey, datasetId);
    return { id, datasetKey: dataset.id, datasetId };
  });

  runAnalysis(db, config, job); // not awaited: it handles its own errors
  return { datasetId, status: 'PROCESSING' };
}

export async function runAnalysis(db, config, job) {
  let outcome = { datasetId: job.datasetId, status: 'FAILED' };
  try {
    const transactions = await loadTransactions(db, job.datasetKey);
    if (!transactions.length) throw new AnalysisError('The dataset has no stored transactions.');
    const result = await requestAnalysis(config, job.datasetId, transactions);
    outcome = { datasetId: job.datasetId, status: 'COMPLETED', result, transactions };
    outcome.ruleAccounts = await applyRules(db, config, outcome);
    await inTransaction(db, async (client) => {
      if (!await finishJob(client, job.id, job.datasetKey, 'COMPLETED')) return;
      await saveResult(client, job.id, result);
      if (result.model.status !== 'SCORED') return;
      const modelKey = await saveModelVersion(client, result.model);
      if (!modelKey) throw new AnalysisError('This model version name was already used. Train a model with a new version.');
      await setJobModel(client, job.id, modelKey);
      await saveRiskResults(client, job.id, job.datasetKey, result.accounts);
    });
  } catch (err) {
    outcome = { datasetId: job.datasetId, status: 'FAILED', jobId: job.id };
    console.error(`Analysis of ${job.datasetId} failed:`, err);
    const message = err instanceof AnalysisError ? err.message : 'The analysis could not be completed.';
    outcome.error = message;
    await inTransaction(db, (client) => finishJob(client, job.id, job.datasetKey, 'FAILED', message))
      .catch((failure) => console.error(`Could not mark ${job.datasetId} as failed:`, failure.message));
  }
  await afterAnalysis(db, config, outcome);
}

// Jobs run inside this server, so any job still running at startup was cut off.
export async function failInterruptedJobs(db) {
  for (const job of await runningJobs(db)) {
    await inTransaction(db, (client) => finishJob(client, job.id, job.datasetKey, 'FAILED',
      'The server restarted during the analysis. Start it again.'));
    await afterAnalysis(db, {}, {
      datasetId: job.datasetId, jobId: job.id, status: 'FAILED', error: 'The server restarted during the analysis.',
    });
  }
}
