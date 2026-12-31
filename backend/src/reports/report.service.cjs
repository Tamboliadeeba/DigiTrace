'use strict';
const { randomBytes } = require('node:crypto');
const { HttpError } = require('./errors.cjs');

const allow = () => true;

/**
 * pythonUrl / internalHeaders - same as your other Node -> Python calls.
 * canAccessCase(user, case)   - use the SAME rule as in Phase 11.
 */
function createReportService({
  repository,
  pythonUrl,
  internalHeaders = {},
  getInvestigatorId = (user) => user?.investigatorId,
  canAccessCase = allow,
  includeInvestigatorIdentity = allow,
  timeoutMs = 120000,
}) {
  if (!repository || !pythonUrl) throw new Error('repository and pythonUrl are required');
  const endpoint = `${pythonUrl.replace(/\/+$/, '')}/internal/report`;

  async function collect(db, caseId, user) {
    const record = await db.findCase(caseId);
    if (!record) throw new HttpError(404, 'Case not found');
    if (!(await canAccessCase(user, record))) {
      throw new HttpError(403, 'You do not have access to this case');
    }
    const complaint = await db.findComplaint(record.complaintId);
    if (!complaint) throw new HttpError(404, 'The complaint for this case was not found');
    const dataset = await db.findDataset(record.datasetId);
    if (!dataset) throw new HttpError(404, 'The dataset for this case was not found');
    if (dataset.status !== 'COMPLETED') {
      throw new HttpError(409, 'Dataset analysis is not completed, so no report can be made yet');
    }
    const accounts = await db.findAccountResults(record.datasetId);
    if (accounts.length === 0) throw new HttpError(409, 'Account risk results are missing');
    const transactions = await db.findTransactions(record.datasetId);
    if (transactions.length === 0) throw new HttpError(409, 'The dataset has no transactions');
    const history = await db.findHistory(caseId);
    return {
      case: record, complaint, dataset, accounts, transactions, history,
    };
  }

  async function render(payload) {
    let response;
    let bytes;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...internalHeaders },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      bytes = Buffer.from(await response.arrayBuffer());
    } catch (cause) {
      throw new HttpError(503, 'The report service is unavailable. Try again shortly');
    }
    if ([502, 503, 504].includes(response.status)) {
      throw new HttpError(503, 'The report service is unavailable. Try again shortly');
    }
    if (!response.ok || !bytes.subarray(0, 4).equals(Buffer.from('%PDF'))) {
      throw new Error(`Report service failed (${response.status}): ${bytes.toString().slice(0, 500)}`);
    }
    return bytes;
  }

  return {
    async createReport({ user, caseId }) {
      const investigatorId = getInvestigatorId(user);
      if (!investigatorId) throw new HttpError(403, 'No investigator identity in this login');

      // The database connection is released before the PDF is rendered.
      const data = await repository.snapshot((db) => collect(db, caseId, user));

      const now = new Date();
      const stamp = now.toISOString().replace(/\D/g, '').slice(0, 14);
      const reportId = `RPT-${caseId}-${stamp}-${randomBytes(3).toString('hex').toUpperCase()}`;

      let requestedBy = String(investigatorId);
      if (!(await includeInvestigatorIdentity(user, data.case))) {
        requestedBy = null;
        data.history = data.history.map((entry) => ({ ...entry, by: null }));
        data.dataset.uploadedBy = null;
      }

      const pdf = await render({
        ...data, reportId, generatedAt: now.toISOString(), requestedBy,
      });
      return { pdf, reportId, fileName: `DigiTrace_${caseId}_Investigation_Report.pdf` };
    },
  };
}

module.exports = { createReportService };
