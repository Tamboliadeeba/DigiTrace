import { useEffect, useRef, useState } from 'react';
import cytoscape from 'cytoscape';

const bank = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2"><path d="M3 9l9-6 9 6zM6 11v7M12 11v7M18 11v7M3 21h18"/></svg>')}`;
const glow = (color, size) => ({ 'border-color': color, 'underlay-color': color, width: size, height: size });
const STYLE = [
  { selector: 'node', style: { 'background-color': '#0B2345', 'background-image': bank, 'background-width': '55%', 'background-height': '55%', 'border-width': 3, 'underlay-opacity': 0.2, 'underlay-padding': 7, 'underlay-shape': 'ellipse', label: 'data(id)', color: '#FFFFFF', 'font-size': 13, 'text-valign': 'bottom', 'text-margin-y': 8 } },
  { selector: 'node[riskLevel="LOW"]', style: glow('#A9D8FF', 42) },
  { selector: 'node[riskLevel="MEDIUM"]', style: glow('#27C5F5', 52) },
  { selector: 'node[riskLevel="HIGH"]', style: glow('#F5C84C', 62) },
  { selector: 'node.picked', style: { width: 84, height: 84, 'underlay-opacity': 0.45, 'underlay-padding': 14 } },
  { selector: 'edge', style: { width: 1.5, 'curve-style': 'bezier', 'target-arrow-shape': 'triangle', 'line-color': '#A9D8FF', 'target-arrow-color': '#A9D8FF', color: '#FFFFFF', 'font-size': 10, 'text-background-color': '#071B38', 'text-background-opacity': 0.9 } },
  { selector: 'edge.near', style: { width: 3, 'line-color': '#27C5F5', 'target-arrow-color': '#27C5F5' } },
  { selector: 'edge.high', style: { 'line-color': '#F5C84C', 'target-arrow-color': '#F5C84C' } },
  { selector: 'edge.amount, edge.picked', style: { label: 'data(money)' } },
  { selector: 'edge.picked', style: { width: 5 } },
  { selector: '.nolabel', style: { label: '' } },
  { selector: '.hidden', style: { display: 'none' } },
];
const layout = (cy) => {
  cy.layout({ name: 'circle', animate: false }).run();
  cy.layout({ name: 'cose', animate: false, randomize: false, nodeRepulsion: () => 12000, idealEdgeLength: () => 120, padding: 50 }).run();
};
export const money = (n) => (n == null ? 'Not Available' : `₹${Number(n).toLocaleString('en-IN')}`);
export const when = (t) => new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
export { layout };

export default function Graph({ graph, account, edge, risk, links, labels, cyRef, onNode, onEdge }) {
  const box = useRef(null);
  const [tip, setTip] = useState(null);

  useEffect(() => {
    const ids = new Set(graph.nodes.map((n) => n.id));
    const high = new Set(graph.nodes.filter((n) => n.riskLevel === 'HIGH').map((n) => n.id));
    const cy = cytoscape({
      container: box.current, style: STYLE, minZoom: 0.1, maxZoom: 4,
      elements: [
        ...graph.nodes.map((n) => ({ group: 'nodes', data: { ...n } })),
        ...graph.edges.filter((e) => ids.has(e.source) && ids.has(e.target)).map((e) => ({
          group: 'edges', data: { ...e, money: money(e.amount) }, classes: high.has(e.source) || high.has(e.target) ? 'high' : '',
        })),
      ],
    });
    layout(cy);
    cy.on('tap', 'node', (e) => onNode(e.target.id()));
    cy.on('tap', 'edge', (e) => onEdge(e.target.data()));
    cy.on('mouseover', 'node, edge', (e) => {
      const d = e.target.data();
      setTip({ ...e.renderedPosition, text: e.target.isNode() ? `${d.id} · ${d.riskLevel} risk`
        : `${d.id}: ${d.source} → ${d.target}\n${d.money}\n${when(d.timestamp)}` });
    });
    cy.on('mouseout pan zoom drag', () => setTip(null));
    cyRef.current = cy;
    return () => { cyRef.current = null; cy.destroy(); };
  }, [graph]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass('picked near hidden nolabel amount');
      cy.nodes().forEach((n) => {
        if (risk && n.data('riskLevel') !== risk && n.id() !== account) n.addClass('hidden');
        if (labels === 'none') n.addClass('nolabel');
      });
      cy.edges().forEach((e) => {
        const { source, target, id } = e.data();
        const out = source === account, into = target === account;
        if (out || into) e.addClass('near');
        if (links === 'none' || (links === 'in' && !into) || (links === 'out' && !out)) e.addClass('hidden');
        if (labels === 'all') e.addClass('amount');
        if (id === edge?.id) e.addClass('picked').connectedNodes().removeClass('hidden').addClass('picked');
      });
      if (account) cy.getElementById(account).addClass('picked');
    });
  }, [graph, account, edge, risk, links, labels]);

  return (
    <div className="box canvas">
      <div ref={box} className="cy" aria-label="Transaction network graph" />
      {tip && <div className="tip" style={{ left: tip.x + 12, top: tip.y + 12 }}>{tip.text}</div>}
      <div className="legend"><b>Account Risk Legend</b>{['LOW', 'MEDIUM', 'HIGH'].map((r) => <p key={r}><i className={r} />{r} Risk Account</p>)}</div>
    </div>
  );
}
