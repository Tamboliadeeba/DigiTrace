// EDIT THIS FILE to match your schema. Every table, column and status name lives here.
// These are ASSUMED names: they were written without access to the DigiTrace repository.
module.exports = {
  timezone: 'Asia/Kolkata',
  // REQUIRED choice: 'all' = every investigator sees everything;
  // 'own' = cases/datasets (and data derived from them) limited to req.user.id.
  access: null,
  tables: {
    complaints: { name: 'complaints', status: 'status' },
    cases: { name: 'cases', id: 'id', status: 'status', createdAt: 'created_at', complaintId: 'complaint_id', owner: 'investigator_id' },
    history: { name: 'case_history', id: 'id', caseId: 'case_id', action: 'action', createdAt: 'created_at' },
    datasets: { name: 'datasets', id: 'id', fileName: 'file_name', status: 'status', rowCount: 'row_count', uploadedAt: 'uploaded_at', completedAt: 'analysed_at', owner: 'uploaded_by' },
    transactions: { name: 'transactions', id: 'id', datasetId: 'dataset_id', ref: 'transaction_id', sender: 'sender_account', receiver: 'receiver_account', amount: 'amount', time: 'transaction_time' },
    risk: { name: 'account_risk_assessments', id: 'id', datasetId: 'dataset_id', account: 'account_id', score: 'risk_score', level: 'risk_level', assessedAt: 'created_at' },
  },
  // Compared case-insensitively.
  statuses: {
    complaints: { pending: ['pending'], underReview: ['under_review'], resolved: ['resolved'], rejected: ['rejected'] },
    cases: { open: ['open'], closed: ['closed'] },
    datasets: { analysed: ['analysed', 'completed'], pending: ['uploaded', 'pending', 'processing'], failed: ['failed'] },
  },
};
