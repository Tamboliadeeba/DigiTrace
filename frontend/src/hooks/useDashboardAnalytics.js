import { useCallback, useEffect, useRef, useState } from 'react';

// `load` must be a stable function (module-level or memoised).
// Call it only from pages already behind your investigator route guard.
export function useDashboardAnalytics(load) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await load();
      if (id === latest.current) setState({ data, loading: false, error: null });
    } catch (error) {
      if (id === latest.current) setState((s) => ({ ...s, loading: false, error }));
    }
  }, [load]);
  useEffect(() => {
    refresh();
    return () => { latest.current++; };
  }, [refresh]);
  return { ...state, refresh };
}
