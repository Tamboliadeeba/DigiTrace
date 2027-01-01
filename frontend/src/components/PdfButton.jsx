// The one "Download PDF" button for a case report.
import { useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../api/index.js';
import { save } from '../format.js';
import { Msg } from './ui.jsx';

// Give it key={caseId} so that a message never carries over to another case.
export function PdfButton({ caseId, className = 'btn', confirmFirst, children }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState({});

  async function download() {
    if (confirmFirst && !window.confirm(confirmFirst)) return;
    setBusy(true); setResult({});
    const name = `DigiTrace_${caseId}_Report.pdf`;
    try {
      save(await api.casePdf(caseId), name);
      setResult({ ok: `Download started: ${name}` });
    } catch (e) { setResult({ error: e.message }); }
    setBusy(false);
  }

  return (
    <>
      <button className={className} disabled={busy} onClick={download}><Download size={16} />{busy ? 'Preparing PDF…' : 'Download PDF'}</button>
      {children}
      <Msg {...result} />
    </>
  );
}
