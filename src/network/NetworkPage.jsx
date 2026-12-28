import { useEffect, useRef, useState } from 'react';
import Icon from '../icons.jsx';
import PortalLayout from '../complaints/PortalLayout.jsx';
import { getSession } from '../auth/authService.js';
import { ROUTES } from '../routes.js';
import * as api from './service.js';
import Graph, { layout } from './Graph.jsx';
import Panel from './Panel.jsx';
import SignIn from './SignIn.jsx';
import './network.css';

const NAV = [['Dashboard', 'home', 'invDashboard'], ['Investigation Cases', 'report', 'cases'], ['Transaction Analysis', 'docSearch', 'analysis'],
  ['Mule Account Detection', 'user', 'mules'], ['Network Visualization', 'network', 'network'], ['Risk Assessment', 'shield', 'risk'],
  ['Investigation Reports', 'report', 'reports'], ['Alerts & Notifications', 'bell', 'alerts']];
const ACCOUNT = [['Investigator Profile', 'user', 'invProfile'], ['Settings', 'gear', 'settings']];
const KEY = 'digitrace.dataset';

function Network() {
  const [input, setInput] = useState(() => sessionStorage.getItem(KEY) ?? '');
  const [dataset, setDataset] = useState(input);
  const [run, setRun] = useState(0);
  const [graph, setGraph] = useState(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [account, setAccount] = useState('');
  const [edge, setEdge] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [find, setFind] = useState('');
  const [query, setQuery] = useState('');
  const [risk, setRisk] = useState('');
  const [links, setLinks] = useState('all');
  const [labels, setLabels] = useState('ids');
  const cy = useRef(null);

  // Wait for analysis to finish, then load the graph.
  useEffect(() => {
    if (!dataset) return;
    let timer, stopped = false;
    setGraph(null); setAccount(''); setEdge(null); setStatus('Loading…');
    async function poll() {
      try {
        const d = await api.getStatus(dataset);
        if (stopped) return;
        if (d.status === 'FAILED') return setStatus('Analysis failed for this dataset.');
        if (d.status !== 'COMPLETED') {
          setStatus(`Dataset status: ${d.status}`);
          timer = setTimeout(poll, 3000);
          return;
        }
        const g = await api.getGraph(dataset);
        if (!stopped) { setGraph(g); setStatus(''); }
      } catch (e) { if (!stopped) setStatus(e.message); }
    }
    poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [dataset, run]);

  useEffect(() => {
    setDetail(null); setError('');
    if (!account) return;
    let stale = false;
    api.getAccount(dataset, account).then((d) => !stale && setDetail(d), (e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [account]);

  const open = (id) => { sessionStorage.setItem(KEY, id); setInput(id); setDataset(id); setRun((n) => n + 1); };
  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) return setStatus('Choose a CSV file.');
    const header = (await file.slice(0, 2000).text()).split('\n')[0].replace(/["\r\ufeff]/g, '').split(',').map((s) => s.trim());
    const missing = ['transaction_id', 'from_account', 'to_account', 'amount', 'timestamp'].filter((c) => !header.includes(c));
    if (missing.length) return setStatus(`Missing columns: ${missing.join(', ')}`);
    setBusy(true); setStatus('Uploading…');
    try {
      const { datasetId, rows } = await api.uploadDataset(file);
      setStatus(`Uploaded ${rows} rows. Starting analysis…`);
      try { await api.analyze(datasetId); } catch (err) { if (err.status !== 409) throw err; }
      open(datasetId);
    } catch (err) { setStatus(err.message); }
    setBusy(false);
  }

  const select = (id) => { setAccount(id); setEdge(null); };
  function search(text) {
    const q = text.trim().toLowerCase();
    if (!q || !graph) return;
    const node = graph.nodes.find((n) => n.id.toLowerCase() === q) ?? graph.nodes.find((n) => n.id.toLowerCase().includes(q));
    if (!node) return setStatus(`No account matches “${text}”.`);
    setStatus(''); select(node.id);
    cy.current.animate({ center: { eles: cy.current.getElementById(node.id) }, zoom: 1.3 }, { duration: 300 });
  }
  const zoom = (factor) => cy.current?.zoom({ level: cy.current.zoom() * factor, renderedPosition: { x: cy.current.width() / 2, y: cy.current.height() / 2 } });
  const reset = () => { setRisk(''); setLinks('all'); setLabels('ids'); setFind(''); setStatus(''); if (cy.current) layout(cy.current); };
  const pick = (label, value, set, options) => (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
  );

  return (
    <PortalLayout active="network" title="Network Visualization" query={query} setQuery={setQuery} onSearch={() => search(query)}
      nav={NAV} account={ACCOUNT} portalName="INVESTIGATION PORTAL" home="invDashboard" signOut={ROUTES.network}
      userLabel={getSession()?.investigatorId} linkNotes={false}>
      {() => <>
        <section className="box hero">
          <Icon name="network" />
          <div><h1>Network <b>Visualization</b></h1><p>Explore connected financial accounts and visualize suspicious transaction relationships.</p></div>
          <span className="crest"><Icon name="shield" /></span>
        </section>
        <form className="box filters" onSubmit={(e) => { e.preventDefault(); if (input.trim()) open(input.trim()); }}>
          <input aria-label="Dataset ID" placeholder="Dataset ID" value={input} onChange={(e) => setInput(e.target.value)} />
          <button className="btn solid">Load</button>
          <label className="btn">Upload CSV<input type="file" accept=".csv" hidden disabled={busy} onChange={upload} /></label>
        </form>
        <form className="box filters" onSubmit={(e) => { e.preventDefault(); search(find); }}>
          <button type="button" className="btn" aria-label="Zoom in" onClick={() => zoom(1.25)}>＋</button>
          <button type="button" className="btn" aria-label="Zoom out" onClick={() => zoom(0.8)}>−</button>
          <button type="button" className="btn" aria-label="Reset graph" onClick={reset}>⟳</button>
          <input type="search" aria-label="Search Account ID" placeholder="Search Account ID..." value={find} onChange={(e) => setFind(e.target.value)} />
          {pick('Risk level', risk, setRisk, [['', 'All Risk Levels'], ['HIGH', 'HIGH'], ['MEDIUM', 'MEDIUM'], ['LOW', 'LOW']])}
          {pick('Transaction links', links, setLinks, [['all', 'All Transaction Links'], ['in', 'Incoming Transactions'], ['out', 'Outgoing Transactions'], ['none', 'Hide Transaction Links']])}
          {pick('Labels', labels, setLabels, [['all', 'Show All Labels'], ['ids', 'Show Account IDs'], ['none', 'Hide Labels']])}
        </form>
        {status && <p className="box" role="status">{status}</p>}
        <div className="network">
          {graph?.nodes.length
            ? <Graph graph={graph} account={account} edge={edge} risk={risk} links={links} labels={labels} cyRef={cy} onNode={select} onEdge={setEdge} />
            : <div className="box canvas empty"><h2>No transaction network available.</h2><p>Load or upload a dataset that has been analysed.</p></div>}
          <Panel graph={graph ?? { nodes: [], edges: [] }} account={account} edge={edge} detail={detail} error={error} onBack={() => setEdge(null)} />
        </div>
      </>}
    </PortalLayout>
  );
}

export default function NetworkPage() {
  return getSession()?.role === 'investigator' ? <Network /> : <SignIn />;
}
