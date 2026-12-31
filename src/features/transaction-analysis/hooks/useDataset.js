import { useCallback, useEffect, useRef, useState } from 'react';
import { datasetService } from '../services/datasetService';

const STORE = 'digitrace.datasetId';
const POLL_MS = 3000;
const EMPTY = { status: null, flaggedAccounts: null, graph: null, highRisk: null, loading: false, error: '' };

// The contract has no "list datasets" endpoint, so the last ID is remembered locally.
export function useDataset() {
  const [datasetId, setDatasetId] = useState(() => localStorage.getItem(STORE) || '');
  const [run, setRun] = useState(0);
  const [state, setState] = useState(EMPTY);
  const [upload, setUpload] = useState({ busy: false, fileName: '', rows: null, message: '', error: '' });
  const [starting, setStarting] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    if (!datasetId) { setState(EMPTY); return undefined; }
    const ctrl = new AbortController();
    let timer;
    let failures = 0;
    setState({ ...EMPTY, loading: true });

    const poll = async () => {
      try {
        const s = await datasetService.status(datasetId, ctrl.signal);
        failures = 0;
        if (s.status === 'COMPLETED') {
          const [graph, high] = await Promise.allSettled([
            datasetService.graph(datasetId, ctrl.signal),
            datasetService.accounts(datasetId, 'HIGH', ctrl.signal),
          ]);
          if (ctrl.signal.aborted) return;
          setState({
            status: s.status,
            flaggedAccounts: s.flaggedAccounts ?? null,
            graph: graph.status === 'fulfilled' ? graph.value : null,
            highRisk: high.status === 'fulfilled' ? high.value.accounts.length : null,
            loading: false,
            error: [graph, high].filter((r) => r.status === 'rejected').map((r) => r.reason.message).join(' '),
          });
          return;
        }
        setState({ ...EMPTY, status: s.status, loading: s.status === 'PROCESSING' });
        if (s.status === 'PROCESSING') timer = setTimeout(poll, POLL_MS);
      } catch (e) {
        if (ctrl.signal.aborted) return;
        failures += 1;
        const retry = (e.status === 0 || e.status >= 500) && failures < 5;
        setState((p) => ({ ...p, loading: retry, error: e.message }));
        if (retry) timer = setTimeout(poll, POLL_MS);
      }
    };
    poll();
    return () => { ctrl.abort(); clearTimeout(timer); };
  }, [datasetId, run]);

  const select = useCallback((id) => {
    const clean = id.trim();
    if (!clean) return;
    localStorage.setItem(STORE, clean);
    setDatasetId(clean);
    setRun((r) => r + 1);
  }, []);

  const analyze = useCallback(async (id) => {
    if (lock.current) return;
    lock.current = true;
    setStarting(true);
    try {
      await datasetService.analyze(id);
      select(id);
    } catch (e) {
      if (e.status === 409) select(id); // already running: just watch it
      else setState((p) => ({ ...p, loading: false, error: e.message }));
    } finally {
      lock.current = false;
      setStarting(false);
    }
  }, [select]);

  const uploadFile = useCallback(async (file) => {
    setUpload({ busy: true, fileName: file.name, rows: null, message: 'Uploading…', error: '' });
    try {
      const res = await datasetService.upload(file);
      setUpload({ busy: false, fileName: file.name, rows: res.rows, message: 'Uploaded', error: '' });
      localStorage.setItem(STORE, res.datasetId);
      setState(EMPTY);
      await analyze(res.datasetId);
    } catch (e) {
      setUpload({ busy: false, fileName: file.name, rows: null, message: '', error: e.message });
    }
  }, [analyze]);

  const rejectFile = (fileName, error) => setUpload({ busy: false, fileName, rows: null, message: '', error });

  return { datasetId, ...state, upload, starting, select, analyze, uploadFile, rejectFile };
}
