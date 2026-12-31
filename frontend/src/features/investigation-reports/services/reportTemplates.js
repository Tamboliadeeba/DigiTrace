export const SECTIONS = [
  { key: 'TRANSACTION_ANALYSIS', label: 'Transaction Analysis', icon: 'swap' },
  { key: 'RISK_ASSESSMENT', label: 'Risk Assessment', icon: 'shield' },
  { key: 'NETWORK_VISUALIZATION', label: 'Network Visualization', icon: 'network' },
];
const ALL = SECTIONS.map((s) => s.key);

// Frontend templates only. "allows" says which optional sections a type can contain.
export const REPORT_TYPES = [
  { key: 'ACCOUNT', label: 'Account Investigation Report', allows: ALL, needsAccount: true },
  { key: 'TRANSACTION', label: 'Transaction Analysis Report', allows: ['TRANSACTION_ANALYSIS'] },
  { key: 'MULE', label: 'Mule Account Detection Report', allows: ALL, mule: true },
  { key: 'NETWORK', label: 'Network Analysis Report', allows: ['NETWORK_VISUALIZATION'] },
  { key: 'RISK', label: 'Risk Assessment Report', allows: ['RISK_ASSESSMENT'] },
  { key: 'COMPREHENSIVE', label: 'Comprehensive Investigation Report', allows: ALL, mule: true },
];
export const typeOf = (key) => REPORT_TYPES.find((t) => t.key === key) || REPORT_TYPES[0];
