// SAMPLE DATA copied from the design. The API contract has no endpoint that
// returns any of these. Replace this file when the backend provides them.
export const stats = [
  { label: 'Total Cases', value: 42, change: 6, icon: 'folder' },
  { label: 'Under Investigation', value: 18, change: 12, icon: 'search' },
  { label: 'Resolved', value: 14, change: 8, icon: 'check' },
  { label: 'High Risk Cases', value: 10, change: 11, icon: 'warning', gold: true }
];

// [day of December, total cases, high risk]
export const trend = [
  [1, 9, 3], [3, 12, 6], [5, 16, 8], [7, 16, 6], [8, 21, 9], [10, 19, 7], [11, 21, 10], [13, 15, 7],
  [15, 18, 9], [16, 21, 12], [18, 22, 14], [20, 22, 10], [22, 31, 16], [23, 25, 14], [24, 23, 10], [26, 23, 11]
];

export const risk = [
  { label: 'High Risk', value: 68, color: '#F5C84C' },
  { label: 'Medium Risk', value: 22, color: '#27C5F5' },
  { label: 'Low Risk', value: 10, color: '#A9D8FF' }
];

export const activity = [
  ['10:18 AM', 'New high-risk transaction detected (Case #SW-1048)'],
  ['09:47 AM', 'Mule account pattern identified in Case #SW-1047'],
  ['09:32 AM', 'Investigation report generated for Case #SW-1045'],
  ['08:50 AM', 'Evidence added to Case #SW-1044']
];

export const networks = [
  ['Mumbai, IN', 24], ['Delhi, IN', 19], ['Pune, IN', 17], ['Bengaluru, IN', 14]
];
