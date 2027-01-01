import { useCallback, useEffect, useState } from 'react';

// Load data from the API. Returns { data, error, loading, reload }.
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let stale = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    fn().then(
      (data) => !stale && setState({ data, error: '', loading: false }),
      (e) => !stale && setState({ data: null, error: e.message, loading: false }),
    );
    return () => { stale = true; };
  }, [...deps, tick]);
  return { ...state, reload: useCallback(() => setTick((t) => t + 1), []) };
}
