import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const box = { background: '#0B2345', border: '1px solid #1769AA', borderRadius: 8, padding: 12, marginTop: 8, overflowX: 'auto' };
const ctl = { background: '#071B38', color: '#FFFFFF', border: '1px solid #1769AA', borderRadius: 6, padding: '6px 10px', marginRight: 8 };
const show = (v) => (v == null ? 'Unavailable' : v);
const date = (v) => (v ? new Date(v).toLocaleString() : 'Unavailable');

function Chart({ data, keys }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data}>
        <XAxis dataKey="name" stroke="#A9D8FF" /><YAxis stroke="#A9D8FF" /><Tooltip contentStyle={{ background: '#071B38' }} /><Legend />
        {keys.map((k, i) => <Bar key={k} dataKey={k} fill={i ? '#F5C84C' : '#27C5F5'} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function ModelMonitoringPage({ api }) {
  const [data, setData] = useState(null);
  const [detail, setDetail] = useState(null);
  const [datasetId, setDatasetId] = useState('');
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [overview, list, drift] = await Promise.all([api.overview(), api.versions(), api.drift()]);
      setData({ overview, versions: list.versions, drift });
    } catch (e) { setError(e.message); }
  }, [api]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (job?.status !== 'RUNNING') return undefined;
    const timer = setTimeout(async () => {
      try {
        const next = await api.job(job.jobId);
        setJob({ ...next });
        if (next.status !== 'RUNNING') load();
      } catch (e) { setError(e.message); setJob({ ...job }); }
    }, 3000);
    return () => clearTimeout(timer);
  }, [job, api, load]);

  const act = async (fn) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  if (!data) return <p role="status">{error || 'Loading model monitoring…'}</p>;
  const { overview, versions, drift } = data;
  const active = overview.active;
  const m = active?.metrics;
  const names = ['accuracy', 'precision', 'recall', 'f1'];

  return (
    <div style={{ background: '#071B38', color: '#FFFFFF', padding: 16 }}>
      <h2>Model Monitoring</h2>
      {error && <p role="alert" style={{ color: '#F5C84C' }}>{error}</p>}
      <div style={box}>
        Active {show(active?.versionId)} · Status {show(active?.status)} · Predictions {overview.statistics.total} ·
        Trained {date(active?.trainedAt)} · Evaluated {date(active?.evaluatedAt)} · Drift {show(overview.driftStatus)}
      </div>
      <div style={box}>
        <h3>Test performance</h3>
        <p>{names.map((n) => `${n}: ${show(m?.[n])}`).join(' · ')}</p>
        {m ? (
          <>
            <Chart data={names.filter((n) => m[n] != null).map((n) => ({ name: n, score: m[n] }))} keys={['score']} />
            {m.confusion && <p>True positives {m.confusion.tp} · True negatives {m.confusion.tn} · False positives {m.confusion.fp} · False negatives {m.confusion.fn}</p>}
            {m.evaluationData === 'synthetic' && <p style={{ color: '#F5C84C' }}>Measured on made-up training data, so it does not show real-world accuracy.</p>}
          </>
        ) : <p>No labelled evaluation data for this model.</p>}
      </div>
      <div style={box}>
        <h3>Data drift</h3>
        <p>Drift is a signal to investigate, not proof that performance dropped. Last checked {date(drift.checkedAt)}.</p>
        {drift.results.map((r) => (
          <div key={r.feature}>
            <strong>{r.feature}</strong> · PSI {show(r.psi)} · {r.status}
            {r.current && <Chart data={r.baseline.map((b, i) => ({ name: `bin ${i + 1}`, baseline: b, current: r.current[i] }))} keys={['baseline', 'current']} />}
          </div>
        ))}
      </div>
      <div style={box}>
        <table style={{ width: '100%', textAlign: 'left' }}>
          <thead><tr>{['Model ID', 'Algorithm', 'Trained', 'Precision', 'Recall', 'F1', 'Status', 'Action'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {versions.map((v) => (
              <tr key={v.versionId}>
                <td>{v.versionId}</td><td>{show(v.algorithm)}</td><td>{date(v.trainedAt)}</td>
                <td>{show(v.metrics?.precision)}</td><td>{show(v.metrics?.recall)}</td><td>{show(v.metrics?.f1)}</td><td>{v.status}</td>
                <td><button style={ctl} onClick={() => act(async () => setDetail(await api.details(v.versionId)))}>View</button>
                  {overview.canManage && [
                    v.status === 'READY' && !v.approvedAt && 'approve',
                    v.status === 'READY' && v.approvedAt && 'activate',
                    v.status === 'INACTIVE' && v.activatedAt && 'rollback',
                  ].filter(Boolean).map((a) => (
                    <button key={a} style={ctl} disabled={busy} onClick={() => act(async () => { await api.change(v.versionId, a); setDetail(null); await load(); })}>{a}</button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {detail && (
        <div style={box}>
          <h3>{detail.versionId}</h3>
          {detail.evaluations.length === 0 && <p>No evaluations recorded.</p>}
          {detail.evaluations.map((e) => <p key={e.split}>{e.split}: {names.map((n) => `${n} ${show(e.metrics[n])}`).join(', ')}</p>)}
        </div>
      )}
      {overview.canManage && (
        <div style={box}>
          <h3>Retraining</h3>
          <input style={ctl} placeholder="Labelled dataset ID" value={datasetId} onChange={(e) => setDatasetId(e.target.value)} />
          <button style={ctl} disabled={busy || !datasetId || job?.status === 'RUNNING'} onClick={() => act(async () => setJob(await api.retrain(datasetId)))}>Start training</button>
          {job && <p>Job {job.jobId}: {job.status} {job.error}</p>}
        </div>
      )}
    </div>
  );
}
