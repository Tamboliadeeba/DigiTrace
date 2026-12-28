export default function DatasetAnalysisStatus({ datasetId, status, error }) {
  return (
    <div className="dt-status" role="status">
      {datasetId ? <span>Dataset <b>{datasetId}</b></span> : <span>No dataset selected</span>}
      {status && <span className={`dt-pill ${status}`}>{status === 'PROCESSING' && <i className="dt-spin" />}{status}</span>}
      {status === 'FAILED' && <span className="dt-warn">Analysis failed. You can try again.</span>}
      {error && <span className="dt-warn">{error}</span>}
    </div>
  );
}
