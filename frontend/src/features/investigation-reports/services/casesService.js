import { request, requestBlob } from '../../mule-detection/services/apiClient';

const id = encodeURIComponent;
export const getCase = (caseId) => request(`/cases/${id(caseId)}`);
export const getCaseReportPdf = (caseId) => requestBlob(`/cases/${id(caseId)}/report`);
export const pdfName = (caseId) => `DigiTrace_Investigation_${String(caseId).replace(/[^\w-]/g, '_')}.pdf`;

/* The contract has no "list cases" endpoint and GET case does not return its dataset.
   The Mule Account Detection page records the cases it creates, as
   { "datasetId|complaintId": caseId }. That is the only case list available. */
export function knownCases() {
  try {
    return Object.entries(JSON.parse(localStorage.getItem('digitrace.cases')) || {}).map(([key, caseId]) => {
      const [datasetId, complaintId] = key.split('|');
      return { caseId, datasetId, complaintId };
    });
  } catch { return []; }
}
