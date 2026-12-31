// `get` is your API client's GET function (from src/api/client.js). It must resolve
// to the parsed JSON body and reject on non-2xx responses.
export function fetchDashboardAnalytics(get, { days = 30, limit = 10 } = {}) {
  return get(`/investigator/dashboard/analytics?days=${days}&limit=${limit}`);
}

// Mock mode only: an empty-database response, so no invented figures can leak into the UI.
export async function mockDashboardAnalytics() {
  return {
    overview: { totalComplaints: 0, pendingComplaints: 0, underReviewComplaints: 0, resolvedComplaints: 0, rejectedComplaints: 0, totalCases: 0, openCases: 0, closedCases: 0, totalDatasets: 0, analysedDatasets: 0 },
    riskDistribution: { high: 0, medium: 0, low: 0, totalAccounts: 0, averageRiskScore: null, percentages: { high: null, medium: null, low: null } },
    transactionSummary: { totalTransactions: 0, totalAmount: 0, averageAmount: null, uniqueAccounts: 0 },
    activity: { caseCreationTrend: [], transactionTrend: [], recentActivities: [] },
    datasetSummary: { totalDatasets: 0, analysedDatasets: 0, pendingDatasets: 0, failedDatasets: 0, totalRowsProcessed: 0, recentUploads: [] },
    complaintCaseSummary: { complaintsWithCase: 0, casesWithoutComplaint: 0 },
    unavailable: [],
  };
}

// Chart helpers. null = data unavailable; [] = genuinely nothing to plot.
function slices(source, pairs) {
  if (!source || pairs.some(([, key]) => source[key] == null)) return null;
  const rows = pairs.map(([name, key]) => ({ name, value: source[key] }));
  return rows.some((r) => r.value > 0) ? rows : [];
}
export const toRiskChart = (d) => slices(d?.riskDistribution, [['High', 'high'], ['Medium', 'medium'], ['Low', 'low']]);
export const toComplaintChart = (d) => slices(d?.overview, [['Pending', 'pendingComplaints'], ['Under review', 'underReviewComplaints'], ['Resolved', 'resolvedComplaints'], ['Rejected', 'rejectedComplaints']]);
export const toDatasetChart = (d) => slices(d?.datasetSummary, [['Analysed', 'analysedDatasets'], ['Pending', 'pendingDatasets'], ['Failed', 'failedDatasets']]);
