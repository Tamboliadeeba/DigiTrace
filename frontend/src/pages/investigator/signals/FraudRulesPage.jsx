import { useCallback, useEffect, useState } from 'react';

const box = { background: '#0B2345', border: '1px solid #1769AA', borderRadius: 8, padding: 12, marginTop: 8, overflowX: 'auto' };
const ctl = { background: '#071B38', color: '#FFFFFF', border: '1px solid #1769AA', borderRadius: 6, padding: '6px 10px', marginRight: 8 };

export default function FraudRulesPage({ api }) {
  const [data, setData] = useState(null);
  const [rule, setRule] = useState(null);
  const [draft, setDraft] = useState({ description: '', params: {} });
  const [datasetId, setDatasetId] = useState('');
  const [accounts, setAccounts] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const act = async (fn) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  const load = useCallback(async () => {
    try {
      const [list, stats] = await Promise.all([api.list(), api.stats()]);
      setData({ ...list, stats });
    } catch (e) { setError(e.message); }
  }, [api]);
  useEffect(() => { load(); }, [load]);

  const open = async (id) => {
    const r = await api.get(id);
    setRule(r);
    setDraft({ description: r.description, params: r.params });
  };
  const save = (change) => act(async () => { await change(); await load(); await open(rule.ruleId); });

  return (
    <div style={{ background: '#071B38', color: '#FFFFFF', padding: 16 }}>
      <h2>Fraud Detection Rules</h2>
      <p style={{ color: '#A9D8FF' }}>Findings are investigation indicators, not proof of fraud.</p>
      {error && <p role="alert" style={{ color: '#F5C84C' }}>{error}</p>}
      {!data && !error && <p>Loading rules…</p>}
      {data && (
        <>
          <p>Total {data.stats.total} · Active {data.stats.active} · Disabled {data.stats.disabled} · Rules triggered {data.stats.rulesTriggered} · High/critical findings {data.stats.highFindings}</p>
          <div style={box}>
            <table style={{ width: '100%', textAlign: 'left' }}>
              <thead><tr>{['ID', 'Name', 'Category', 'Description', 'Severity', 'Status', 'Updated'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {data.rules.map((r) => (
                  <tr key={r.ruleId}>
                    <td>{r.ruleId}</td>
                    <td><button style={ctl} onClick={() => act(() => open(r.ruleId))}>{r.name}</button></td>
                    <td>{r.category}</td><td>{r.description}</td><td style={{ color: '#F5C84C' }}>{r.severity}</td>
                    <td>{r.enabled ? 'Enabled' : 'Disabled'}</td><td>{new Date(r.updatedAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {rule && (
        <div style={box}>
          <h3>{rule.ruleId} · {rule.name}</h3>
          <p>{rule.category} · {rule.severity} · {rule.enabled ? 'Enabled' : 'Disabled'} · {rule.matches} matching records</p>
          <p>{rule.explanation}</p>
          {data.canManage ? (
            <>
              <textarea style={{ ...ctl, width: '100%' }} aria-label="Description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              {Object.entries(draft.params).map(([k, v]) => (
                <label key={k} style={{ marginRight: 8 }}>{k} <input style={ctl} type="number" step="any" value={v}
                  onChange={(e) => setDraft({ ...draft, params: { ...draft.params, [k]: Number(e.target.value) } })} /></label>
              ))}
              <p>
                <button style={ctl} disabled={busy} onClick={() => save(() => api.update(rule.ruleId, draft))}>Save</button>
                <button style={ctl} disabled={busy} onClick={() => save(() => api.setEnabled(rule.ruleId, !rule.enabled))}>{rule.enabled ? 'Disable' : 'Enable'}</button>
              </p>
            </>
          ) : <p>{rule.description} Conditions: {JSON.stringify(rule.params)}</p>}
          <ul>{rule.history.map((h) => <li key={h.at}>{new Date(h.at).toLocaleString()} changed by {h.by}</li>)}</ul>
        </div>
      )}
      <h3>Dataset results</h3>
      <input style={ctl} placeholder="Dataset ID, e.g. DS001" value={datasetId} onChange={(e) => setDatasetId(e.target.value)} />
      <button style={ctl} disabled={busy || !datasetId} onClick={() => act(async () => { setAccounts(null); setAccounts((await api.results(datasetId)).accounts); })}>Show</button>
      {accounts?.length === 0 && <p>No accounts in the results.</p>}
      {accounts?.map((a) => (
        <div key={a.accountId} style={box}>
          <strong>{a.accountId}</strong> · ML {a.riskScore} ({a.riskLevel}) · Combined {a.combinedScore} ({a.combinedLevel}) · {a.triggered.length} rules · Highest {a.highestSeverity || 'none'}
          <ul>{a.triggered.map((t) => <li key={t.ruleId}>{t.ruleId} {t.name} ({t.severity}): {t.explanation} Observed: {JSON.stringify(t.observed)}. Transactions: {t.transactionIds.join(', ')}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}
