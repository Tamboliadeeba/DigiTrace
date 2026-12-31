import { useRef, useState } from 'react';
import { FileUp, Play } from 'lucide-react';
import { REQUIRED_COLUMNS, validateCsv } from '../utils/csv';
import DatasetAnalysisStatus from './DatasetAnalysisStatus';

export default function DatasetUpload({ dataset }) {
  const input = useRef(null);
  const [id, setId] = useState('');
  const { upload, datasetId, status, starting } = dataset;
  const busy = upload.busy || starting || status === 'PROCESSING';

  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const problem = await validateCsv(file);
    if (problem) dataset.rejectFile(file.name, problem);
    else dataset.uploadFile(file);
  };

  return (
    <section className="dt-card dt-dataset">
      <div className="dt-dataset-row">
        <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={pick} />
        <button className="dt-btn" disabled={busy} onClick={() => input.current.click()}><FileUp size={18} /> Upload CSV</button>
        <form className="dt-dataset-row" onSubmit={(e) => { e.preventDefault(); dataset.select(id); setId(''); }}>
          <label className="dt-input compact"><input placeholder="Open dataset ID..." value={id} onChange={(e) => setId(e.target.value)} /></label>
          <button className="dt-btn ghost" disabled={!id.trim()}>Load</button>
        </form>
        {datasetId && (
          <button className="dt-btn ghost" disabled={busy} onClick={() => dataset.analyze(datasetId)}>
            <Play size={16} /> {status === 'COMPLETED' ? 'Re-analyse' : 'Analyse'}
          </button>
        )}
        <DatasetAnalysisStatus {...dataset} />
      </div>
      <p className="dt-caption left">Required columns: {REQUIRED_COLUMNS.join(', ')}</p>
      {upload.fileName && (
        <p className={upload.error ? 'dt-warn' : 'dt-muted'} role="status">
          {upload.fileName}: {upload.error || `${upload.message}${upload.rows != null ? ` · ${upload.rows} rows` : ''}`}
        </p>
      )}
    </section>
  );
}
