'use strict';
const { HttpError } = require('./errors.cjs');

const allow = () => true;

/**
 * getInvestigatorId(user) - reads the ID from your verified JWT payload.
 * canAccess*(user, record) - your access policy (default: any investigator).
 */
function createCaseService({
  repository,
  getInvestigatorId = (user) => user?.investigatorId,
  canAccessComplaint = allow,
  canAccessDataset = allow,
  canAccessCase = allow,
}) {
  if (!repository) throw new Error('repository is required');

  function investigator(user) {
    const value = getInvestigatorId(user);
    if (!value) throw new HttpError(403, 'No investigator identity in this login');
    return String(value);
  }

  async function ensure(check, user, record) {
    if (!(await check(user, record))) {
      throw new HttpError(403, 'You do not have access to this record');
    }
  }

  async function loadCase(user, caseId) {
    const record = await repository.findCase(caseId);
    if (!record) throw new HttpError(404, 'Case not found');
    await ensure(canAccessCase, user, record);
    return record;
  }

  return {
    async createCase({ user, complaintId, datasetId }) {
      const investigatorId = investigator(user);
      const complaint = await repository.findComplaint(complaintId);
      if (!complaint) throw new HttpError(404, 'Complaint not found');
      await ensure(canAccessComplaint, user, complaint);
      const dataset = await repository.findDataset(datasetId);
      if (!dataset) throw new HttpError(404, 'Dataset not found');
      await ensure(canAccessDataset, user, dataset);

      try {
        return await repository.createCase({ complaintId, datasetId, investigatorId });
      } catch (err) {
        if (err.code === '23505' && err.constraint === 'cases_complaint_dataset_unique') {
          throw new HttpError(409, 'A case already exists for this complaint and dataset');
        }
        if (err.code === '23503') { // removed between the check and the insert
          throw new HttpError(404, 'Complaint or dataset not found');
        }
        throw err;
      }
    },

    async listCases({ user, status }) {
      investigator(user);
      const cases = await repository.listCases(status);
      const visible = await Promise.all(cases.map((item) => canAccessCase(user, item)));
      return { cases: cases.filter((_, index) => visible[index]) };
    },

    async getCase({ user, caseId }) {
      investigator(user);
      const record = await loadCase(user, caseId);
      return { ...record, history: await repository.findHistory(caseId) };
    },

    async updateCase({ user, caseId, status, remark }) {
      const investigatorId = investigator(user);
      await loadCase(user, caseId);
      const updated = await repository.updateCase({
        caseId,
        status,
        remark,
        investigatorId,
        decide(current) {
          if (current !== status) return status === 'CLOSED' ? 'CASE_CLOSED' : 'CASE_REOPENED';
          if (remark) return 'REMARK_ADDED';
          throw new HttpError(409, `Case is already ${status}. Add a remark to record an update`);
        },
      });
      if (!updated) throw new HttpError(404, 'Case not found');
      return updated;
    },
  };
}

module.exports = { createCaseService };
