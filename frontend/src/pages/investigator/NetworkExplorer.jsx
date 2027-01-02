// Toolbar, graph and side drawer. Used by Network Visualization and by the Money Trail in Case Details.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Link as LinkIcon, RefreshCw, Search, ShieldCheck, Tag, Users, X, ZoomIn, ZoomOut } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Details, Msg, Select } from '../../components/ui.jsx';
import { dateTime, money } from '../../format.js';
import NetworkMap, { KINDS, fit, toLinks } from './NetworkMap.jsx';
import AccountInfo from './AccountInfo.jsx';

export default function NetworkExplorer({ datasetId, nodes, edges, allEdges = edges, suspect, initial = '', emptyText, actions, controls, trail = false }) {
  const [picked, setPicked] = useState(initial);
  const [linkKey, setLinkKey] = useState('');
  const [open, setOpen] = useState(false); // the side drawer stays shut until an account or arrow is chosen
  const [find, setFind] = useState('');
  const [missing, setMissing] = useState('');
  const [risk, setRisk] = useState('');
  const [links, setLinks] = useState('all');
  const [labels, setLabels] = useState(trail ? 'all' : 'key');
  const cy = useRef(null);
  const selected = nodes.some((n) => n.id === picked) ? picked : '';
  const link = linkKey ? toLinks(edges).find((l) => l.key === linkKey) : null;
  const detail = useLoad(() => (selected ? api.account(datasetId, selected) : Promise.resolve(null)), [datasetId, selected]);

  const select = (id) => { setPicked(id); setLinkKey(''); setOpen(true); };
  const selectLink = (key) => { setLinkKey(key); setOpen(true); };
  const close = () => { setOpen(false); setPicked(''); setLinkKey(''); };
  const shown = open && Boolean(link || selected);
  // Lets the page open a transfer from outside the graph, for example from a table row.
  if (controls) controls.current = { showTransfer: (id) => { const e = edges.find((x) => x.id === id); if (e) selectLink(`${e.source}>${e.target}`); } };
  const peers = (id) => new Set(allEdges.filter((e) => e.source === id || e.target === id).map((e) => (e.source === id ? e.target : e.source))).size;
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const zoom = (factor) => cy.current?.zoom({ level: cy.current.zoom() * factor, renderedPosition: { x: cy.current.width() / 2, y: cy.current.height() / 2 } });
  const reset = () => { setRisk(''); setLinks('all'); setLabels(trail ? 'all' : 'key'); close(); setFind(''); setMissing(''); if (cy.current) fit(cy.current); };
  const search = (e) => {
    e.preventDefault();
    const q = find.trim().toLowerCase();
    if (!q) return;
    const hit = nodes.find((n) => n.id.toLowerCase() === q) || nodes.find((n) => n.id.toLowerCase().includes(q));
    setMissing(hit ? '' : `No account matches “${find.trim()}”.`);
    if (hit && cy.current) { select(hit.id); cy.current.center(cy.current.getElementById(hit.id)); }
  };
  const info = detail.data?.accountId === selected ? detail.data : null;
  return (
    <>
      <form className="net-toolbar" onSubmit={search}>
        <button type="button" className="btn" title="Zoom in" aria-label="Zoom in" onClick={() => zoom(1.25)}><ZoomIn size={18} /></button>
        <button type="button" className="btn" title="Zoom out" aria-label="Zoom out" onClick={() => zoom(0.8)}><ZoomOut size={18} /></button>
        <button type="button" className="btn" title="Reset" aria-label="Reset" onClick={reset}><RefreshCw size={18} /></button>
        <label className="net-field net-search"><Search size={16} /><input aria-label="Search Account ID" placeholder="Search Account ID…" value={find} onChange={(e) => { setFind(e.target.value); setMissing(''); }} /></label>
        <label className="net-field"><ShieldCheck size={16} /><Select aria-label="Risk Level" value={risk} onChange={setRisk} options={[['', 'Risk Level'], ...Object.entries(KINDS).map(([k, v]) => [k, v.text])]} /></label>
        <label className="net-field"><LinkIcon size={16} /><Select aria-label="Transaction Links" value={links} onChange={(v) => { setLinks(v); setLinkKey(''); }} options={[['all', 'Transaction Links'], ['both', 'Selected account'], ['in', 'Incoming to selected'], ['out', 'Outgoing from selected'], ['high', 'High-risk links'], ['none', 'Hide links']]} /></label>
        <label className="net-field"><Tag size={16} /><Select aria-label="Show Labels" value={labels} onChange={setLabels} options={[['key', 'Show Labels'], ['all', 'All amounts'], ['ids', 'Account IDs only'], ['none', 'Hide labels']]} /></label>
        {actions}
        {missing && <span className="hint gold-text" role="status">{missing}</span>}
      </form>

      <div className={`net-body ${shown ? 'with-drawer' : ''}`}>
        <section className="card net-stage">
          <NetworkMap cy={cy} nodes={nodes} edges={edges} suspect={suspect} selected={selected} linkKey={link ? linkKey : ''} onSelect={select} onLink={selectLink} onClear={close} risk={risk} links={links} labels={labels} />
          {!nodes.length && <p className="net-empty">{emptyText}</p>}
          <ul className="legend">{Object.entries(KINDS).map(([k, v]) => <li key={k}><i style={{ background: v.color }} />{v.text}</li>)}</ul>
        </section>

        {shown && <aside className={`card net-panel ${link ? '' : 'red'}`} aria-live="polite">
          <header><h3>{link ? <ArrowLeftRight size={18} /> : <Users size={18} />}{link ? 'Selected Link' : 'Selected Account'}</h3>
            <button type="button" className="icon-btn" aria-label="Close panel" onClick={close}><X size={20} /></button></header>
          {link ? <>
            <Details items={[['From', link.source], ['To', link.target], ['Total Amount', money(link.total)], ['Transactions', link.list.length]]} />
            <ul className="net-tx">{link.list.map((e) => <li key={e.id}><b>{money(e.amount)}</b><span>{e.id}{e.type ? `, ${e.type}` : ''}</span><span>{dateTime(e.timestamp)}</span></li>)}</ul>
            {selected && <button type="button" className="btn small" onClick={() => setLinkKey('')}>Back to account</button>}
          </> : info ? <>
            {/* The Money Trail counts only this complaint's transfers. */}
            <AccountInfo info={info} peers={peers(info.accountId)} edges={allEdges} trail={trail} />
          </> : <p>{detail.error ? '' : 'Loading…'}</p>}
          <Msg error={!link && detail.error} />
        </aside>}
      </div>
    </>
  );
}
