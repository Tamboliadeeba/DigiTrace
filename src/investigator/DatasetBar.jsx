import { useEffect, useState } from 'react';
import * as api from '../network/service.js';

const KEY = 'digitrace.dataset';

// Load or upload a dataset. onReady(id) runs once its analysis has completed.
export default function DatasetBar({ onReady }) {
  const [input, setInput] = useState(() => sessionStorage.getItem(KEY) ?? '');
  const [target, setTarget] = useState({ id: input, run: 0 });
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    onReady(null);
    if (!target.id) return;
    let timer, stopped = false;
    setStatus('Loading…');
    async function poll() {
      try {
        const d = await api.getStatus(target.id);
        if (stopped) return;
        if (d.status === 'FAILED') return setStatus('Analysis failed for this dataset.');
        if (d.status !== 'COMPLETED') {
          setStatus(`Dataset status: ${d.status}`);
          timer = setTimeout(poll, 3000);
          return;
        }
        setStatus(''); onReady(target.id);
      } catch (e) { if (!stopped) setStatus(e.message); }
    }
    poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [target]);

  const open = (id) => { sessionStorage.setItem(KEY, id); setInput(id); setTarget((t) => ({ id, run: t.run + 1 })); };
  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) return setStatus('Choose a CSV file.');
    const header = (await file.slice(0, 2000).text()).split('\n')[0].replace(/["\r\ufeff]/g, '').split(',').map((s) => s.trim());
    const missing = ['transaction_id', 'from_account', 'to_account', 'amount', 'timestamp'].filter((c) => !header.includes(c));
    if (missing.length) return setStatus(`Missing columns: ${missing.join(', ')}`);
    setBusy(true); setStatus('Uploading…');
    try {
      const { datasetId, rows } = await api.uploadDataset(file);
      setStatus(`Uploaded ${rows} rows. Starting analysis…`);
      try { await api.analyze(datasetId); } catch (err) { if (err.status !== 409) throw err; }
      open(datasetId);
    } catch (err) { setStatus(err.message); }
    setBusy(false);
  }

  return (
    <>
      <form className="box filters" onSubmit={(e) => { e.preventDefault(); if (input.trim()) open(input.trim()); }}>
        <input aria-label="Dataset ID" placeholder="Dataset ID" value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="btn solid">Load</button>
        <label className="btn">Upload CSV<input type="file" accept=".csv" hidden disabled={busy} onChange={upload} /></label>
      </form>
      {status && <p className="box" role="status">{status}</p>}
    </>
  );
}
