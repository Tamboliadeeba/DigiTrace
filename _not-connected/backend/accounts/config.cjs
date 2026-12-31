// ASSUMED table and column names (written without the DigiTrace repository). Edit to match.
// Set an optional table to null if you do not have it; the API then reports it as unavailable.
module.exports = {
  timezone: 'Asia/Kolkata',
  access: null, // REQUIRED: 'all' or 'own' (only datasets and cases belonging to the investigator)
  datasets: { table: 'datasets', id: 'id', owner: 'uploaded_by' },
  transactions: { table: 'transactions', id: 'id', ref: 'transaction_id', datasetId: 'dataset_id', sender: 'sender_account', receiver: 'receiver_account', amount: 'amount', time: 'transaction_time' },
  risk: { table: 'account_risk_assessments', id: 'id', datasetId: 'dataset_id', account: 'account_id', score: 'risk_score', level: 'risk_level', model: 'model_version', at: 'created_at' },
  // Optional. transactionIds must be a text[] or jsonb column.
  findings: { table: 'business_rule_findings', datasetId: 'dataset_id', account: 'account_id', title: 'title', severity: 'severity', transactionIds: 'transaction_ids', observed: 'observed', explanation: 'explanation', at: 'detected_at' },
  cases: { table: 'cases', id: 'id', status: 'status', owner: 'investigator_id' },
  caseAccounts: { table: 'case_accounts', caseId: 'case_id', datasetId: 'dataset_id', account: 'account_id', at: 'linked_at' },
  caseHistory: { table: 'case_history', caseId: 'case_id', action: 'action', remark: 'remark', at: 'created_at' },
  complaints: { table: 'complaints', id: 'id', status: 'status' },
  complaintAccounts: { table: 'complaint_accounts', complaintId: 'complaint_id', datasetId: 'dataset_id', account: 'account_id' },
  audit: { table: 'audit_logs' }, // the Phase 17 table
  severityOrder: ['low', 'medium', 'high', 'critical'],
};
