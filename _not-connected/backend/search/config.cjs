// ASSUMED table and column names (written without the DigiTrace repository). Edit to match.
// Set a field to null if your table does not have it. Only listed columns are ever returned.
const risk = `(SELECT DISTINCT ON (account_id) account_id, risk_level, dataset_id, created_at
  FROM account_risk_assessments WHERE {datasetScope}
  ORDER BY account_id, created_at DESC, id DESC)`;

module.exports = {
  timezone: 'Asia/Kolkata',
  access: null, // REQUIRED: 'all' or 'own' (limit to the columns named in `owner` / `datasetScoped`)
  datasets: { table: 'datasets', id: 'id', owner: 'uploaded_by' },
  maxExportRows: 5000,
  types: {
    complaint: { from: 'complaints', fields: { id: 'id', reference: 'reference', title: 'subject', status: 'status', createdBy: 'user_id', assignee: 'assigned_to', createdAt: 'created_at' }, search: ['id', 'reference', 'title', 'status'], owner: null },
    case: { from: 'cases', fields: { id: 'id', reference: 'reference', title: 'title', status: 'status', caseId: 'id', assignee: 'investigator_id', createdAt: 'created_at' }, search: ['id', 'reference', 'title', 'status'], owner: 'investigator_id' },
    alert: { from: 'alerts', fields: { id: 'id', title: 'title', description: 'description', category: 'category', severity: 'severity', status: 'status', caseId: 'case_id', datasetId: 'dataset_id', createdAt: 'created_at' }, search: ['id', 'title', 'category', 'severity', 'status'], owner: 'assigned_to' },
    dataset: { from: 'datasets', fields: { id: 'id', title: 'name', reference: 'file_name', status: 'status', datasetId: 'id', createdBy: 'uploaded_by', createdAt: 'uploaded_at' }, search: ['id', 'title', 'reference', 'status'], owner: 'uploaded_by' },
    account: { from: risk, fields: { id: 'account_id', reference: 'account_id', title: 'account_id', riskLevel: 'risk_level', datasetId: 'dataset_id', createdAt: 'created_at' }, search: ['id', 'riskLevel'], datasetScoped: true },
    transaction: { from: 'transactions', fields: { id: 'id', reference: 'transaction_id', title: 'transaction_id', sender: 'sender_account', receiver: 'receiver_account', datasetId: 'dataset_id', createdAt: 'transaction_time' }, search: ['reference', 'sender', 'receiver'], datasetScoped: true, exportable: false },
    history: { from: '(SELECT h.id, h.case_id, h.action, h.created_at, c.investigator_id FROM case_history h JOIN cases c ON c.id = h.case_id)', fields: { id: 'id', title: 'action', caseId: 'case_id', createdAt: 'created_at' }, search: [], owner: 'investigator_id', searchable: false },
  },
};
