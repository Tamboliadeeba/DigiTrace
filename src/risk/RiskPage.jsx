import { useEffect, useState } from 'react';
import Icon from '../icons.jsx';
import PortalLayout from '../complaints/PortalLayout.jsx';
import DatasetBar from '../investigator/DatasetBar.jsx';
import { NAV, ACCOUNT } from '../investigator/nav.js';
import SignIn from '../network/SignIn.jsx';
import { getAccount } from '../network/service.js';
import { money } from '../network/Graph.jsx';
import { authRequest, getSession } from '../auth/authService.js';
import { ROUTES } from '../routes.js';
import { Donut, Gauge, LEVELS } from './charts.jsx';
import '../network/network.css';
import './risk.css';

const SIZE = 10;
const SORTS = {
  high: ['Highest risk first', (a, b) => b.riskScore - a.riskScore], low: ['Lowest risk first', (a, b) => a.riskScore - b.riskScore],
  az: ['Account ID ascending', (a, b) => a.accountId.localeCompare(b.accountId)], za: ['Account ID descending', (a, b) => b.accountId.localeCompare(a.accountId)],
};

function Risk() {
  const [dataset, setDataset] = useState(null);
  const [rows, setRows] = useState(null);
  const [details, setDetails] = useState({});
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [full, setFull] = useState(false);
  const [query, setQuery] = useState('');
  const [find, setFind] = useState('');
  const [level, setLevel] = useState('');
  const [sort, setSort] = useState('high');
  const [page, setPage] = useState(0);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setRows(null); setDetails({}); setSelected(''); setFull(false); setError(''); setPage(0);
    if (!dataset) return;
    let stale = false;
    Promise.all(LEVELS.map((l) => authRequest(`/datasets/${encodeURIComponent(dataset)}/accounts?risk=${l}`)))
      .then((lists) => !stale && setRows(lists.flatMap((d) => d.accounts)), (e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [dataset, version]);

  const counts = Object.fromEntries(LEVELS.map((l) => [l, rows?.filter((r) => r.riskLevel === l).length ?? 0]));
  const shown = (rows ?? []).filter((r) => (!level || r.riskLevel === level) && r.accountId.toLowerCase().includes(find.trim().toLowerCase())).sort(SORTS[sort][1]);
  const pages = Math.max(1, Math.ceil(shown.length / SIZE));
  const visible = shown.slice(page * SIZE, (page + 1) * SIZE);
  const wanted = [...new Set([...visible.map((r) => r.accountId), selected].filter(Boolean))];

  // Details are fetched only for the visible rows and the selected account.
  useEffect(() => {
    let stale = false;
    wanted.filter((id) => !details[id]).forEach((id) => getAccount(dataset, id).then(
      (d) => !stale && setDetails((all) => ({ ...all, [id]: d })),
      (e) => !stale && setDetails((all) => ({ ...all, [id]: { error: e.message } }))));
    return () => { stale = true; };
  }, [wanted.join('|'), rows]);

  const detail = details[selected];
  const ready = detail && !detail.error;
  const pickLevel = (l) => { setLevel(l); setPage(0); };
  const searchFor = (text) => { setFind(text); setPage(0); const hit = rows?.find((r) => r.accountId.toLowerCase() === text.trim().toLowerCase()); if (hit) setSelected(hit.accountId); };
  const empty = !selected ? 'Select an account to view its risk score.' : detail?.error ?? 'Loading account…';
  const reasons = ready ? (detail.reasons?.length ? <ul className="reasons">{detail.reasons.map((r) => <li key={r}>{r}</li>)}</ul> : <p>No reasons provided.</p>) : <p>{empty}</p>;

  return (
    <PortalLayout active="risk" title="Risk Assessment" query={query} setQuery={setQuery} onSearch={() => { setFull(false); searchFor(query); }}
      nav={NAV} account={ACCOUNT} portalName="INVESTIGATION PORTAL" home="invDashboard" signOut={ROUTES.risk}
      userLabel={getSession()?.investigatorId} linkNotes={false}>
      {() => <>
        <section className="box hero">
          <Icon name="shield" />
          <div><h1>Risk <b>Assessment</b></h1><p>Evaluate suspicious accounts using AI-generated risk scores and explainable indicators.</p></div>
          <span className="crest"><Icon name="shield" /></span>
        </section>
        <div hidden={full}><div className="stack"><DatasetBar onReady={setDataset} /></div></div>
        {full && ready ? <section className="box">
          <button className="btn" onClick={() => setFull(false)}>← Back to Risk Assessment</button>
          <h2>Account Risk Assessment</h2>
          <Gauge detail={detail} />
          <dl className="rows">{[['Account Reference', detail.accountId], ['Risk Score', `${detail.riskScore} / 100`], ['Risk Category', detail.riskLevel],
            ['Total Incoming', money(detail.totalIn)], ['Total Outgoing', money(detail.totalOut)]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <h3>Detection Reasons</h3>{reasons}
          <button className="btn" onClick={() => { setFull(false); setTimeout(() => document.getElementById('records')?.scrollIntoView()); }}>Return to Account Records</button>
        </section> : <>
          <section className="stats">
            {[['user', 'Accounts Assessed', rows?.length], ['alert', 'High Risk', rows && counts.HIGH], ['info', 'Medium Risk', rows && counts.MEDIUM], ['check', 'Low Risk', rows && counts.LOW]]
              .map(([icon, label, n]) => <div className={`box ${icon}`} key={label}><Icon name={icon} /><p><strong>{n?.toLocaleString('en-IN') ?? '—'}</strong>{label}</p></div>)}
          </section>
          <div className="analytics">
            <section className="box"><h2>Overall Account Risk Distribution</h2><Donut counts={counts} total={rows?.length ?? 0} onPick={pickLevel} /></section>
            <section className="box"><h2>Account Risk Score</h2>{ready ? <Gauge detail={detail} /> : <p>{empty}</p>}</section>
            <section className="box flagged"><h2>Why Was This Account Flagged?</h2>{reasons}
              <button className="btn solid" disabled={!ready} onClick={() => setFull(true)}>View Full Assessment →</button></section>
            <section className="box factors"><h2>Risk Contributing Factors</h2><p>Detailed factor scores are not available in the current API.</p>{ready && reasons}</section>
          </div>
          <section className="box" id="records">
            <h2><Icon name="report" />Risk Assessment Records</h2>
            <div className="filters">
              <input type="search" aria-label="Search Account ID" placeholder="Search Account ID..." value={find} onChange={(e) => searchFor(e.target.value)} />
              <select aria-label="Risk level" value={level} onChange={(e) => pickLevel(e.target.value)}><option value="">All Risk Levels</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
              <select aria-label="Sort" value={sort} onChange={(e) => { setSort(e.target.value); setPage(0); }}>{Object.entries(SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
              <button className="btn" disabled={!dataset} onClick={() => setVersion((v) => v + 1)}>Refresh</button>
            </div>
            {error ? <p role="alert">{error}</p> : !dataset ? <p>Load an analysed dataset to see records.</p> : !rows ? <div className="skeleton" />
              : !visible.length ? <p>No accounts match.</p>
              : <div className="scroll"><table>
                <thead><tr>{['Account Reference', 'Risk Score', 'Risk Category', 'Key Risk Indicators', 'Last Assessed', 'Action'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{visible.map((r) => {
                  const [first, ...rest] = details[r.accountId]?.reasons ?? [];
                  return (
                    <tr key={r.accountId} className={r.accountId === selected ? 'selected' : ''} onClick={() => setSelected(r.accountId)}>
                      <td>{r.accountId}</td><td><span className={`pill ${r.riskLevel}`}>{r.riskScore} / 100</span></td><td>{r.riskLevel}</td>
                      <td className="why">{first ?? (details[r.accountId] ? 'Not Available' : 'Loading…')}{rest.length > 0 && <details><summary>{rest.length} more</summary>{rest.map((x) => <p key={x}>{x}</p>)}</details>}</td>
                      <td>Not Available</td><td><button className="btn" onClick={() => setSelected(r.accountId)}>View Details →</button></td>
                    </tr>
                  );
                })}</tbody>
              </table></div>}
            {pages > 1 && <p className="pager"><button className="btn" disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>Page {page + 1} of {pages}<button className="btn" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</button></p>}
          </section>
        </>}
      </>}
    </PortalLayout>
  );
}

export default function RiskPage() {
  return getSession()?.role === 'investigator' ? <Risk /> : <SignIn />;
}
