import { useCallback, useEffect, useState } from 'react';

const NEXT = {
  NEW: ['ACKNOWLEDGED', 'DISMISSED'],
  ACKNOWLEDGED: ['UNDER_INVESTIGATION', 'RESOLVED', 'DISMISSED'],
  UNDER_INVESTIGATION: ['RESOLVED', 'DISMISSED'],
};
const COLOR = { CRITICAL: '#F5C84C', HIGH: '#F5C84C', MEDIUM: '#27C5F5', LOW: '#A9D8FF', INFO: '#FFFFFF' };
const box = { background: '#0B2345', border: '1px solid #1769AA', borderRadius: 8, padding: 12, marginTop: 8 };
const ctl = { background: '#071B38', color: '#FFFFFF', border: '1px solid #1769AA', borderRadius: 6, padding: '6px 10px', marginRight: 8 };

export default function AlertsPage({ api }) {
  const [filter, setFilter] = useState({ status: '', severity: '', page: 1 });
  const [data, setData] = useState(null);
  const [stats, setStats] = useState(null);
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(filter).filter(([, v]) => v));
      const [list, s] = await Promise.all([api.list(params), api.stats()]);
      setData(list);
      setStats(s);
    } catch (e) { setData(null); setError(e.message); }
  }, [api, filter]);
  useEffect(() => { load(); }, [load]);

  const open = async (id) => {
    try { setSelected(await api.get(id)); setRemarks(''); } catch (e) { setError(e.message); }
  };
  const change = async (status) => {
    setBusy(true);
    try {
      await api.setStatus(selected.id, status, remarks);
      await load();
      await open(selected.id);
    } catch (e) { setError(e.message); }
    setBusy(false);
  };
  const select = (key, options, label) => (
    <select style={ctl} aria-label={label} value={filter[key]} onChange={(e) => setFilter({ ...filter, [key]: e.target.value, page: 1 })}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );

  return (
    <div style={{ background: '#071B38', color: '#FFFFFF', padding: 16 }}>
      <h2>Investigation alerts</h2>
      <p style={{ color: '#A9D8FF' }}>Alerts are signals for review, not proof of fraud.</p>
      {stats && <p>Last 24 hours: {stats.last24Hours} · {Object.entries(stats.bySeverity).map(([k, n]) => `${k}: ${n}`).join(' · ')}</p>}
      {select('status', ['NEW', 'ACKNOWLEDGED', 'UNDER_INVESTIGATION', 'RESOLVED', 'DISMISSED'], 'All statuses')}
      {select('severity', Object.keys(COLOR), 'All severities')}
      {error && <p role="alert" style={{ color: '#F5C84C' }}>{error} <button style={ctl} onClick={load}>Retry</button></p>}
      {!data && !error && <p>Loading alerts…</p>}
      {data?.alerts.length === 0 && <p>No alerts match these filters.</p>}
      {data?.alerts.map((a) => (
        <div key={a.id} style={box}>
          <strong style={{ color: COLOR[a.severity] }}>{a.severity}</strong> · {a.status}
          <div><button style={ctl} onClick={() => open(a.id)}>{a.title}</button></div>
          {selected?.id === a.id && (
            <div>
              <p>{selected.description}</p>
              <p>Dataset {selected.datasetId}{selected.riskScore != null && ` · Risk score ${selected.riskScore}`}</p>
              {NEXT[selected.status] && <input style={ctl} placeholder="Remarks (optional)" value={remarks} onChange={(e) => setRemarks(e.target.value)} />}
              {(NEXT[selected.status] || []).map((s) => <button key={s} style={ctl} disabled={busy} onClick={() => change(s)}>{s}</button>)}
              <ul>{selected.history.map((h, i) => <li key={i}>{new Date(h.at).toLocaleString()} {h.action} {h.newValue} {h.remarks}</li>)}</ul>
            </div>
          )}
        </div>
      ))}
      {data && data.total > data.limit && (
        <p>
          <button style={ctl} disabled={filter.page === 1} onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>Previous</button>
          <button style={ctl} disabled={filter.page * data.limit >= data.total} onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>Next</button>
        </p>
      )}
    </div>
  );
}
