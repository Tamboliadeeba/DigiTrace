import { useCallback, useEffect, useState } from 'react';

// Load data from the API. Returns { data, error, loading, reload, setData }.
// While `dirty`, asks before a reload, a closed tab or a link would throw the text away.
export function useUnsavedWarning(dirty, message) {
  useEffect(() => {
    if (!dirty) return;
    const unload = (e) => { e.preventDefault(); e.returnValue = ''; };
    const click = (e) => {
      if (e.target.closest?.('a[href]:not([download])') && !window.confirm(message)) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', click, true); };
  }, [dirty, message]);
}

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
  // Puts a newer copy in place, for example the one returned by a save.
  const setData = useCallback((next) => setState((s) => ({ data: typeof next === 'function' ? next(s.data) : next, error: '', loading: false })), []);
  return { ...state, setData, reload: useCallback(() => setTick((t) => t + 1), []) };
}
