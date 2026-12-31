import { useEffect, useState } from 'react';
import { getAccount } from '../services/accountService';

export function useAccountDetails(datasetId, accountId) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const key = datasetId && accountId ? `${datasetId}/${accountId}` : null;
  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    setState({ key, loading: true });
    getAccount(datasetId, accountId)
      .then((data) => alive && setState({ key, data }))
      .catch((e) => alive && setState({ key, error: e.message }));
    return () => { alive = false; };
  }, [key, attempt]);
  const fresh = state.key === key ? state : { loading: Boolean(key) };
  return { ...fresh, retry: () => setAttempt((n) => n + 1) };
}
