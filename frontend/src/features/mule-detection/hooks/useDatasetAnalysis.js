import { useCallback, useEffect, useRef, useState } from 'react';
import { ANALYSIS_POLL_MS } from '../config';
import * as datasets from '../services/datasetService';
import { getAllAccounts } from '../services/accountService';

const KEY = 'digitrace.dataset';
const stored = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };

/* The contract has no "list datasets" endpoint, so the last selected dataset ID
   is remembered in this browser. Its data is always re-read from the backend. */
export function useDatasetAnalysis(notify) {
  const [dataset, setDataset] = useState(stored);       // { datasetId, fileName?, rows? }
  const [status, setStatus] = useState(null);           // PROCESSING | COMPLETED | FAILED | other
  const [flagged, setFlagged] = useState(null);
  const [accounts, setAccounts] = useState(null);
  const [graph, setGraph] = useState(null);
  const [loading, setLoading] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState(null);
  const current = useRef(dataset?.datasetId);
  const timer = useRef(null);
  const busy = useRef(false);

  const stop = () => clearTimeout(timer.current);
  const stale = (datasetId) => current.current !== datasetId;

  const loadResults = useCallback(async (datasetId) => {
    setLoading(true);
    try {
      const [list, g] = await Promise.all([getAllAccounts(datasetId), datasets.getGraph(datasetId)]);
      if (stale(datasetId)) return;
      setAccounts(list); setGraph(g); setError(null);
    } catch (e) {
      if (!stale(datasetId)) setError(e.message);
    } finally {
      if (!stale(datasetId)) setLoading(false);
    }
  }, []);

  // Reads status once; keeps polling while PROCESSING.
  const check = useCallback(async (datasetId, watched, failures = 0) => {
    stop();
    const again = (n) => { timer.current = setTimeout(() => check(datasetId, true, n), ANALYSIS_POLL_MS); };
    try {
      const d = await datasets.getDataset(datasetId);
      if (stale(datasetId)) return;
      setStatus(d.status); setFlagged(d.flaggedAccounts ?? null); setError(null);
      if (d.status === 'PROCESSING') again(0);
      else if (d.status === 'COMPLETED') {
        if (watched) notify('success', 'Analysis completed. Results refreshed.');
        await loadResults(datasetId);
      } else if (d.status === 'FAILED') notify('error', 'Analysis failed for this dataset.');
    } catch (e) {
      if (stale(datasetId)) return;
      setError(e.message);
      const retryable = e.status === 0 || e.status >= 500;
      if (watched && retryable && failures < 4) again(failures + 1);
      else setStatus(null);
    }
  }, [loadResults, notify]);

  const select = useCallback((next) => {
    stop();
    current.current = next?.datasetId;
    setDataset(next); setStatus(null); setFlagged(null); setAccounts(null); setGraph(null);
    setError(null); setLoading(false);
    try {
      if (next) localStorage.setItem(KEY, JSON.stringify(next));
      else localStorage.removeItem(KEY);
    } catch { /* storage unavailable */ }
    if (next) check(next.datasetId, false);
  }, [check]);

  useEffect(() => {
    if (current.current) check(current.current, false);
    return stop;
  }, [check]);

  const run = useCallback(async () => {
    const datasetId = current.current;
    if (!datasetId) return notify('error', 'Upload or select a dataset first.');
    if (status === 'PROCESSING' || busy.current) return notify('info', 'Analysis is already processing.');
    busy.current = true; setStarting(true);
    try {
      const res = await datasets.startAnalysis(datasetId);
      if (stale(datasetId)) return;
      setStatus(res.status); setAccounts(null); setGraph(null); setFlagged(null);
      notify('info', 'Analysis started.');
      timer.current = setTimeout(() => check(datasetId, true), ANALYSIS_POLL_MS);
    } catch (e) {
      if (e.status === 409) { notify('info', 'Analysis is already processing.'); check(datasetId, true); }
      else if (e.status === 404) { notify('error', 'Dataset not found. Please upload it again.'); select(null); }
      else notify('error', e.message);
    } finally { busy.current = false; setStarting(false); }
  }, [status, notify, check, select]);

  return { dataset, status, flagged, accounts, graph, loading, starting, error, select, run,
    retry: () => dataset && check(dataset.datasetId, false) };
}
