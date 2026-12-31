const CATEGORIES = ['COMPLAINT', 'EVIDENCE', 'INVESTIGATION', 'SUSPICIOUS_TRANSACTION', 'HIGH_RISK_ACCOUNT', 'SYSTEM'];
const MAX_ATTEMPTS = 5;

// type: [category, priority, roles, title, resourceType]
const TYPES = {
  COMPLAINT_SUBMITTED: ['COMPLAINT', 'LOW', ['user', 'investigator'], 'Complaint submitted', 'complaint'],
  COMPLAINT_STATUS: ['COMPLAINT', 'LOW', ['user'], 'Complaint status updated', 'complaint'],
  COMPLAINT_REMARK: ['COMPLAINT', 'LOW', ['user'], 'New investigator update', 'complaint'],
  EVIDENCE_UPLOADED: ['EVIDENCE', 'MEDIUM', ['user', 'investigator'], 'Evidence uploaded', 'complaint'],
  CASE_CREATED: ['INVESTIGATION', 'MEDIUM', ['investigator'], 'Case created', 'case'],
  CASE_UPDATED: ['INVESTIGATION', 'MEDIUM', ['investigator'], 'Case updated', 'case'],
  INVESTIGATION_PROGRESS: ['INVESTIGATION', 'MEDIUM', ['user'], 'Investigation progress', 'complaint'],
  HIGH_RISK_ACCOUNT: ['HIGH_RISK_ACCOUNT', 'HIGH', ['investigator'], 'High-risk account', 'dataset'],
  SUSPICIOUS_TRANSACTION: ['SUSPICIOUS_TRANSACTION', 'HIGH', ['investigator'], 'Suspicious transaction pattern', 'dataset'],
  SUSPICIOUS_NETWORK: ['SUSPICIOUS_TRANSACTION', 'HIGH', ['investigator'], 'Suspicious account network', 'dataset'],
  MODEL_WARNING: ['SYSTEM', 'MEDIUM', ['investigator'], 'Model monitoring warning', 'model'],
  SYSTEM_FAILURE: ['SYSTEM', 'HIGH', ['investigator'], 'Processing failure', 'dataset'],
};

// event: { key, type, message, resourceId, userId?, severity? }
function describe(event) {
  const spec = TYPES[event?.type];
  if (!spec || !event.key || !event.message || !event.resourceId) throw new Error('Invalid notification event');
  const [category, base, roles, title, resourceType] = spec;
  // Only a detection already rated CRITICAL raises a finding to CRITICAL.
  const priority = base === 'HIGH' && event.severity === 'CRITICAL' ? 'CRITICAL' : base;
  const mandatory = priority === 'CRITICAL' || event.type === 'SYSTEM_FAILURE';
  return { category, priority, roles, title, resourceType, mandatory };
}

const afterFailure = (attempts) => (attempts >= MAX_ATTEMPTS
  ? { status: 'FAILED', delaySeconds: 0 }
  : { status: 'PENDING', delaySeconds: 5 * 2 ** attempts });

module.exports = { CATEGORIES, MAX_ATTEMPTS, TYPES, describe, afterFailure };
