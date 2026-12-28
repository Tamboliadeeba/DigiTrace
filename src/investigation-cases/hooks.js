import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from './casesApi';
import { FEATURES, PAGE_SIZE } from './config';
import { dateRange, summarise } from './utils';

export const EMPTY_FILTERS = { search: '', status: '', riskLevel: '', range: '', from: '', to: '' };

export function useStatistics() {
  const [state, setState] = useState({ loading: true, data: {}, error: '' });

  const load = useCallback(async (signal) => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      let data;
      if (FEATURES.statisticsEndpoint) {
        data = await api.getCaseStatistics(signal);
      } else {
        const dashboard = await api.getDashboard(signal);
        data = { activeCases: dashboard.openCases }; // the only case figure Draft v1 provides
      }
      setState({ loading: false, data, error: '' });
    } catch (err) {
      if (err.name !== 'AbortError') setState({ loading: false, data: {}, error: err.message });
    }
  }, []);

  useEffect(() => {
    const c = new AbortController();
    load(c.signal);
    return () => c.abort();
  }, [load]);

  return { ...state, reload: () => load() };
}

/**
 * With the list endpoint: server-side search, filters and pagination.
 * Without it: a table of the cases this investigator created or opened by ID
 * on this visit, every one of them confirmed by the backend.
 */
export function useCaseList() {
  const [filters, setFilters] = useState(EMPTY_FILTERS); // last submitted filters
  const [page, setPage] = useState(1);
  const [remote, setRemote] = useState({ rows: [], totalPages: 1 });
  const [local, setLocal] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const sequence = useRef(0);

  const upsert = useCallback((record) => {
    setLocal((rows) => {
      const old = rows.find((r) => r.caseId === record.caseId);
      return old
        ? rows.map((r) => (r === old ? { ...old, ...record } : r))
        : [record, ...rows];
    });
    setRemote((s) => ({
      ...s,
      rows: s.rows.map((r) => (r.caseId === record.caseId ? { ...r, ...record } : r)),
    }));
  }, []);

  const fetchList = useCallback(async () => {
    if (!FEATURES.caseListEndpoint) return;
    const id = ++sequence.current; // ignore out-of-order responses
    setLoading(true);
    setError('');
    try {
      const { startDate, endDate } = dateRange(filters);
      const res = await api.listCases({
        search: filters.search, status: filters.status, riskLevel: filters.riskLevel,
        startDate, endDate, page, limit: PAGE_SIZE,
      });
      if (id !== sequence.current) return;
      setRemote({ rows: res.cases || [], totalPages: res.pagination?.totalPages || 1 });
    } catch (err) {
      if (id !== sequence.current) return;
      setRemote({ rows: [], totalPages: 1 });
      setError(err.message);
    } finally {
      if (id === sequence.current) setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => { fetchList(); }, [fetchList]);

  const search = async (next) => {
    setError('');
    setPage(1);
    setFilters({ ...next, search: next.search.trim() });
    const term = next.search.trim();
    if (FEATURES.caseListEndpoint || !term) return null;

    // No list endpoint: the only real search is an exact Case ID lookup.
    if (!api.isValidId(term)) {
      setError('Enter an exact Case ID. Account Reference search needs GET /api/cases.');
      return null;
    }
    setLoading(true);
    try {
      const found = summarise(await api.getCase(term));
      upsert(found);
      return found;
    } catch (err) {
      if (err.status !== 404) setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  let rows = remote.rows;
  let totalPages = remote.totalPages;
  if (!FEATURES.caseListEndpoint) {
    const term = filters.search.toLowerCase();
    const matches = local.filter(
      (r) => (!term || r.caseId.toLowerCase() === term) && (!filters.status || r.status === filters.status),
    );
    totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
    rows = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  }

  return { rows, totalPages, page, setPage, loading, error, search, upsert, reload: fetchList };
}

export function useCaseDetails(onLoaded) {
  const [state, setState] = useState({ caseId: null, data: null, loading: false, error: '' });
  const sequence = useRef(0);

  const select = useCallback(async (caseId, row) => {
    const id = ++sequence.current;
    setState({ caseId, data: row || null, loading: true, error: '' });
    try {
      const details = summarise(await api.getCase(caseId));
      if (id !== sequence.current) return;
      const data = { ...row, ...details };
      setState({ caseId, data, loading: false, error: '' });
      onLoaded?.(data);
    } catch (err) {
      if (id === sequence.current) setState({ caseId, data: null, loading: false, error: err.message });
    }
  }, [onLoaded]);

  return { ...state, select };
}

/**
 * OPTIONAL. Use this only if your existing header does not already poll notifications,
 * otherwise the endpoint is polled twice.
 */
export function useCaseNotifications(intervalMs = 10000) {
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const c = new AbortController();
    let timer;
    const poll = async () => {
      try {
        const res = await api.getNotifications(c.signal);
        setNotifications(res.notifications || []);
        setError('');
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message);
        if (err.status === 401 || err.status === 403) return;
      }
      if (!c.signal.aborted) timer = setTimeout(poll, intervalMs);
    };
    poll();
    return () => { c.abort(); clearTimeout(timer); };
  }, [intervalMs]);

  const markRead = async (id) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (err) {
      setError(err.message);
    }
  };

  return { notifications, unreadCount: notifications.filter((n) => !n.read).length, markRead, error };
}
