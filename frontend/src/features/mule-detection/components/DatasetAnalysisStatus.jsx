import React from 'react';
import DatasetUpload from './DatasetUpload';

export default function DatasetAnalysisStatus({ analysis, notify }) {
  const { dataset, status, flagged, error, select, retry } = analysis;
  return (
    <section className="mdd-card mdd-dataset" aria-live="polite">
      <div className="mdd-dataset-info">
        {!dataset && <span>No dataset selected. Upload a transaction CSV to begin.</span>}
        {dataset && (
          <>
            <span>Dataset: <b>{dataset.datasetId}</b></span>
            {dataset.fileName && <span>File: <b>{dataset.fileName}</b></span>}
            {dataset.rows !== undefined && <span>Rows: <b>{dataset.rows}</b></span>}
            <span>Status: <b className="gold">{status || 'Unknown'}</b></span>
            {flagged !== null && <span>Flagged accounts: <b className="gold">{flagged}</b></span>}
          </>
        )}
        {error && <span className="gold">⚠ {error} <button className="mdd-text-btn" onClick={retry}>Retry</button></span>}
      </div>
      <DatasetUpload onSelect={select} notify={notify} />
    </section>
  );
}
