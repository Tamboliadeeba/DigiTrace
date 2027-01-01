import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Circle, CloudUpload, FileText, LoaderCircle, Play, XCircle } from 'lucide-react';
import { api } from '../../api/index.js';
import { Banner, Card, Details } from '../../components/ui.jsx';
import { rememberDataset } from '../../dataset.js';
import './UploadScore.css';
import AccountResults from './AccountResults.jsx';

const COLUMNS = ['transaction_id', 'from_account', 'to_account', 'amount', 'timestamp'];
const KEY = 'digitrace.upload'; // lets this page resume after the investigator visits another one
const size = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

// Quick checks before sending. The server still validates the whole file.
async function checkFile(file) {
  if (!/\.csv$/i.test(file.name)) return 'Invalid file format. Choose a file ending in .csv.';
  if (!file.size) return 'The file is empty.';
  const lines = (await file.slice(0, 65536).text()).split(/\r\n|\r|\n/);
  if (lines.every((l) => !l.trim())) return 'The file is empty.';
  const names = lines[0].split(',').map((n) => n.replace(/"/g, '').trim().toLowerCase());
  const missing = COLUMNS.filter((c) => !names.includes(c));
  if (missing.length) return `Missing required columns: ${missing.join(', ')}. The file must be comma-separated with a header row.`;
  if (file.size <= 65536 && lines.slice(1).every((l) => !l.trim())) return 'The file has column names but no transactions.';
  return '';
}

function Problem({ text }) {
  if (!text) return null;
  const rows = text.startsWith('Row ') ? text.split('; ') : null;
  return <div className="msg error" role="alert">{rows ? <ul>{rows.map((r) => <li key={r}>{r}</li>)}</ul> : text}</div>;
}

const ICONS = { done: CheckCircle2, active: LoaderCircle, failed: XCircle, waiting: Circle };

export function UploadScore() {
  const [params, setParams] = useSearchParams();
  const [datasetId, setDatasetId] = useState(() => params.get('dataset') || sessionStorage.getItem(KEY) || '');
  const [info, setInfo] = useState(null); // GET /datasets/:id. The scoring results will use this.
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(''); // '' | 'uploading' | 'starting'
  const [problem, setProblem] = useState('');
  const [notice, setNotice] = useState('');
  const [over, setOver] = useState(false);
  const latest = useRef(null);

  function keep(id) {
    setDatasetId(id);
    if (id) sessionStorage.setItem(KEY, id); else sessionStorage.removeItem(KEY);
    setParams(id ? { dataset: id } : {}, { replace: true });
  }

  // Follows the real status on the server until the analysis finishes.
  useEffect(() => {
    if (!datasetId || (info && info.status !== 'PROCESSING')) return undefined;
    let stopped = false;
    let timer;
    const poll = async () => {
      try {
        const data = await api.dataset(datasetId);
        if (stopped) return;
        setNotice('');
        setInfo(data);
        if (data.status === 'COMPLETED') rememberDataset(datasetId);
        if (data.status === 'PROCESSING') timer = setTimeout(poll, 2000);
      } catch (e) {
        if (stopped) return;
        if (e.status === 404) { keep(''); setInfo(null); setProblem(e.message); return; }
        setNotice(`Could not check the status (${e.message}) Trying again.`);
        timer = setTimeout(poll, 5000);
      }
    };
    timer = setTimeout(poll, info ? 2000 : 0);
    return () => { stopped = true; clearTimeout(timer); };
  }, [datasetId, info?.status]);

  async function choose(chosen) {
    if (!chosen || busy) return;
    latest.current = chosen;
    keep(''); setInfo(null); setFile(null); setNotice(''); setProblem('');
    const found = await checkFile(chosen).catch(() => 'The file could not be read.');
    if (latest.current !== chosen) return;
    if (found) setProblem(found); else setFile(chosen);
  }

  async function upload() {
    setBusy('uploading'); setProblem('');
    try {
      const { datasetId: id, rows } = await api.uploadDataset(file);
      setInfo({ datasetId: id, rows, fileName: file.name, status: 'UPLOADED' });
      keep(id);
    } catch (e) { setProblem(e.message); }
    setBusy('');
  }

  async function start() {
    setBusy('starting'); setProblem('');
    try {
      await api.analyze(datasetId);
      setInfo((i) => ({ ...i, status: 'PROCESSING', errorMessage: undefined }));
    } catch (e) {
      // 409: it is already running, so follow that run.
      if (e.status === 409) setInfo((i) => ({ ...i, status: 'PROCESSING' }));
      else setProblem(`Analysis could not be started. ${e.message}`);
    }
    setBusy('');
  }

  const status = info?.status;
  const running = status === 'PROCESSING';
  const done = status === 'COMPLETED';
  const failed = status === 'FAILED';
  const steps = [
    ['File uploaded', info ? 'done' : busy === 'uploading' ? 'active' : 'waiting'],
    ['Analysis started', running || done || failed ? 'done' : busy === 'starting' ? 'active' : 'waiting'],
    ['Analysis processing', running ? 'active' : done || failed ? 'done' : 'waiting'],
    [failed ? 'Analysis failed' : 'Analysis completed', failed ? 'failed' : done ? 'done' : 'waiting'],
  ];

  return (
    <>
      <Banner icon={CloudUpload} title="Upload &" accent="Score" text="Upload a transaction file and run the analysis." />
      <div className="grid two">
        <Card className="csv-card" title="Transaction file" icon={CloudUpload}>
          <label
            className={`drop csv-drop ${over ? 'over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files[0]); }}
          >
            <CloudUpload size={34} />
            <strong>Choose a CSV file</strong>
            <span className="hint">or drag it here</span>
            <input type="file" accept=".csv" disabled={!!busy} onChange={(e) => { choose(e.target.files[0]); e.target.value = ''; }} />
          </label>
          <p className="hint">Required columns: {COLUMNS.map((c) => <code key={c}>{c}</code>)}</p>
          <p className="hint">Timestamps need a time zone, for example 2026-12-20T10:30:00+05:30.</p>
          {file && (
            <div className="file-row">
              <FileText size={22} />
              <div><strong>{file.name}</strong><span className="hint">{size(file.size)}</span></div>
              {!info && <button className="btn primary" disabled={!!busy} onClick={upload}>{busy === 'uploading' ? 'Uploading…' : 'Upload file'}</button>}
            </div>
          )}
          <Problem text={problem} />
        </Card>
        <Card title="Analysis status" icon={Play}>
          <ol className="run-steps" aria-live="polite">
            {steps.map(([text, state]) => {
              const Icon = ICONS[state];
              return <li key={text} className={state}><Icon size={20} />{text}<span className="sr-only">: {state}</span></li>;
            })}
          </ol>
          {(busy || running) && <progress className="working" aria-label="Working" />}
          {info && <Details items={[['Dataset ID', info.datasetId || datasetId], ['File', info.fileName], ['Transactions', info.rows]]} />}
          {failed && <Problem text={info.errorMessage || 'The analysis could not be completed.'} />}
          {done && <p className="msg ok" role="status">Analysis completed for {info.datasetId || datasetId}.</p>}
          {notice && <p className="hint" role="status">{notice}</p>}
          {(status === 'UPLOADED' || failed) && (
            <button className="btn primary big" disabled={!!busy} onClick={start}>{busy === 'starting' ? 'Starting…' : failed ? 'Retry analysis' : 'Start analysis'}</button>
          )}
          {!info && <p className="hint">{datasetId ? 'Checking the last upload…' : 'Upload a file to start the analysis.'}</p>}
        </Card>
      </div>
      {done && <AccountResults key={datasetId} info={info} busy="" loading={false} />}
    </>
  );
}
