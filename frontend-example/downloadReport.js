// Optional helper. If your API client already downloads files, use that instead,
// and keep your mock mode branch as it is.
export async function downloadCaseReport(caseId, { token, baseUrl = '' }) {
  const response = await fetch(`${baseUrl}/api/cases/${encodeURIComponent(caseId)}/report`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Could not download the report');
  }
  const header = response.headers.get('Content-Disposition') || '';
  const fileName = header.match(/filename="([^"]+)"/)?.[1]
    || `DigiTrace_${caseId}_Investigation_Report.pdf`;
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}
