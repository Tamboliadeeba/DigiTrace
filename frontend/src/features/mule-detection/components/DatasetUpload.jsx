import React, { useRef, useState } from 'react';
import Icon from './Icon';
import { uploadDataset, validateCsv, REQUIRED_COLUMNS } from '../services/datasetService';

export default function DatasetUpload({ onSelect, notify }) {
  const input = useRef(null);
  const [progress, setProgress] = useState(null);
  const [manual, setManual] = useState('');

  async function handle(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const problem = await validateCsv(file);
    if (problem) return notify('error', problem);
    setProgress(0);
    try {
      const r = await uploadDataset(file, setProgress);
      onSelect({ datasetId: r.datasetId, rows: r.rows, fileName: file.name });
      notify('success', `${file.name} uploaded: ${r.rows} rows.`);
    } catch (err) { notify('error', err.message); }
    finally { setProgress(null); }
  }

  return (
    <div className="mdd-upload">
      <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={handle} />
      <button className="mdd-btn" onClick={() => input.current.click()} disabled={progress !== null}
        title={`Required columns: ${REQUIRED_COLUMNS.join(', ')}`}>
        <Icon name="upload" size={17} />{progress === null ? 'Upload CSV' : `Uploading ${progress}%`}
      </button>
      <form onSubmit={(e) => { e.preventDefault(); if (manual.trim()) { onSelect({ datasetId: manual.trim() }); setManual(''); } }}>
        <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="or dataset ID" aria-label="Dataset ID" />
        <button className="mdd-btn ghost">Load</button>
      </form>
    </div>
  );
}
