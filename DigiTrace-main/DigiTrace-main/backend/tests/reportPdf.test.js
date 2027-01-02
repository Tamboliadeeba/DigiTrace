import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderReport } from '../src/services/reportPdf.js';

const side = { count: 200, amount: 5000, accounts: 3 };
const transfer = { id: 'T1', from: 'A', to: 'B', amount: 25, timestamp: '2026-01-01T10:00:00+05:30', reported: false };
const report = {
  reportId: 'RPT-CASE001-20260101', generatedOn: '2026-01-01', caseId: 'CASE001', status: 'OPEN',
  complaint: { complainant: 'Asha', description: 'Paid ₹500 — नमस्ते. '.repeat(100), amount: 500 },
  suspect: { account: 'B', riskScore: 90, riskLevel: 'HIGH' }, reasons: ['Reason.'], findings: ['Finding.'], trail: [],
  analysis: { received: side, sent: side, first: transfer.timestamp, last: transfer.timestamp, transfers: Array(200).fill(transfer), more: 0 },
  history: [], evidence: [], disclaimer: 'Not proof of fraud.',
};

test('draws a long report over several pages', async () => {
  const pdf = await renderReport(report);
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.toString('latin1').match(/\/Type \/Page\b/g).length > 3);
});
