// The large graph on the Network Visualization page. Case Details uses NetworkGraph.jsx.
import { useEffect, useMemo, useRef } from 'react';
import cytoscape from 'cytoscape';
import { money } from '../../format.js';
import { halo, PICKED_GLOW } from './glow.js';

export const KINDS = {
  LOW: { color: '#2388FF', text: 'Normal Account' },
  MEDIUM: { color: '#22E6F2', text: 'Suspicious Account' },
  HIGH: { color: '#FFD04A', text: 'High-Risk Mule Account' },
  UNKNOWN: { color: '#BFE6FF', text: 'Unknown Account' },
};
export const kindOf = (level) => (KINDS[level] ? level : 'UNKNOWN');

const bank = (color) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10 12 4l9 6zM5 21h14M4 18h16M7 11v6M12 11v6M17 11v6"/></svg>`)}`;

// One line per sender and receiver pair. The transactions behind it are listed when it is selected.
export function toLinks(edges) {
  const map = new Map();
  edges.forEach((e) => {
    const key = `${e.source}>${e.target}`;
    if (!map.has(key)) map.set(key, { key, source: e.source, target: e.target, total: 0, list: [] });
    const link = map.get(key);
    link.total += e.amount;
    link.list.push(e);
  });
  return [...map.values()];
}

const STYLE = [
  { selector: 'node', style: {
    width: 'data(size)', height: 'data(size)', 'background-color': '#08214a', 'border-width': 3.5, 'border-color': 'data(color)',
    'background-image': 'data(icon)', 'background-width': '56%', 'background-height': '56%',
    'underlay-color': 'data(color)', 'underlay-opacity': 0.16, 'underlay-padding': 7, 'underlay-shape': 'ellipse',
    label: 'data(id)', color: '#fff', 'font-size': 15, 'font-weight': 700, 'text-valign': 'bottom', 'text-margin-y': 9,
    'text-background-color': '#061a38', 'text-background-opacity': 0.85, 'text-background-padding': 3, 'text-background-shape': 'roundrectangle',
  } },
  // Added after the layout has run, so the halo does not push the nodes apart.
  { selector: 'node.glow', style: {
    'background-image': (n) => [halo(n.hasClass('picked') ? PICKED_GLOW : n.data('color')), n.data('icon')],
    'background-width': ['210%', '56%'], 'background-height': ['210%', '56%'], 'background-clip': ['none', 'node'],
    'background-image-containment': ['over', 'inside'], 'bounds-expansion': 40,
  } },
  { selector: 'node.suspect', style: { shape: 'diamond', 'background-color': '#4a3a0a', 'border-color': '#FFD04A', 'border-width': 6, width: 92, height: 92 } },
  { selector: 'edge', style: {
    width: 1.8, 'curve-style': 'bezier', 'control-point-step-size': 46, 'line-color': '#27D3F5',
    'target-arrow-color': '#27D3F5', 'target-arrow-shape': 'triangle', 'arrow-scale': 1.2,
    'mid-source-arrow-shape': 'circle', 'mid-source-arrow-color': '#bff6ff',
    'underlay-color': '#27D3F5', 'underlay-opacity': 0.12, 'underlay-padding': 3,
    color: '#eaf8ff', 'font-size': 11, 'font-weight': 600,
    'text-background-color': '#061a38', 'text-background-opacity': 0.95, 'text-background-padding': 3, 'text-background-shape': 'roundrectangle',
  } },
  { selector: 'edge.high', style: { 'line-color': '#FFD04A', 'target-arrow-color': '#FFD04A', 'mid-source-arrow-color': '#fff1b8', 'underlay-color': '#FFD04A' } },
  { selector: 'edge.amount', style: { label: 'data(label)' } },
  { selector: 'node.picked', style: { 'border-width': 6, 'underlay-color': '#ff4d5e', 'underlay-opacity': 0.55, 'underlay-padding': 13, 'font-size': 16 } },
  { selector: 'edge.picked', style: { width: 4.5, 'underlay-opacity': 0.35, 'z-index': 20 } },
  { selector: '.faded', style: { opacity: 0.12 } },
  { selector: '.hidden', style: { display: 'none' } },
  { selector: 'node.nolabel', style: { label: '' } },
];

// Force layout, then widened so that the graph fills a landscape canvas.
function arrange(graph) {
  const nodes = graph.nodes();
  if (!nodes.length) return;
  // A money trail reads left to right: one column for each step the money took.
  if (nodes.every((n) => n.data('layer') !== undefined)) {
    const columns = {};
    nodes.forEach((n) => { (columns[n.data('layer')] ||= []).push(n); });
    Object.entries(columns).forEach(([x, list]) => list.forEach((n, i) => n.position({ x: x * 260, y: (i - (list.length - 1) / 2) * 140 })));
    fit(graph);
    return;
  }
  nodes.positions((n, i) => ({ x: 300 * Math.cos((2 * Math.PI * i) / nodes.length), y: 300 * Math.sin((2 * Math.PI * i) / nodes.length) }));
  graph.layout({ name: 'cose', animate: false, randomize: false, fit: false, nodeDimensionsIncludeLabels: true, nodeRepulsion: () => 22000, nodeOverlap: 30, idealEdgeLength: () => 115, componentSpacing: 45 }).run();
  const box = nodes.boundingBox();
  if (box.w && box.h && graph.height()) {
    const stretch = Math.min(1.8, Math.max(0.7, (graph.width() / graph.height()) / (box.w / box.h)));
    nodes.positions((n) => ({ x: n.position('x') * stretch, y: n.position('y') }));
  }
  fit(graph);
}
export function fit(graph) {
  graph.resize();
  graph.fit(undefined, 45);
  if (graph.zoom() > 1.25) { graph.zoom(1.25); graph.center(); }
  graph.scratch('_fitted', view(graph));
}
const view = (graph) => `${graph.zoom()} ${graph.pan().x} ${graph.pan().y}`;

// The canvas changes size when the side drawer opens or closes. A graph the investigator has not
// moved is fitted again. A zoomed, dragged or searched view keeps its zoom and its centre.
function follow(graph, before, now) {
  if (view(graph) === graph.scratch('_fitted')) return fit(graph);
  graph.resize();
  graph.panBy({ x: (now.w - before.w) / 2, y: (now.h - before.h) / 2 });
  const picked = graph.$('node.picked');
  if (picked.length) {
    const { x, y } = picked.renderedPosition();
    if (x < 0 || y < 0 || x > now.w || y > now.h) graph.center(picked);
  }
}

export default function NetworkMap({ cy, nodes, edges, suspect, selected, linkKey, onSelect, onLink, onClear, risk, links, labels }) {
  const box = useRef(null);
  const handlers = useRef({});
  handlers.current = { onSelect, onLink, onClear };
  const key = useMemo(() => JSON.stringify([nodes, edges]), [nodes, edges]);

  useEffect(() => {
    const pairs = toLinks(edges);
    const level = Object.fromEntries(nodes.map((n) => [n.id, kindOf(n.riskLevel)]));
    const degree = {};
    pairs.forEach((p) => { degree[p.source] = (degree[p.source] || 0) + 1; degree[p.target] = (degree[p.target] || 0) + 1; });
    const graph = cytoscape({
      container: box.current,
      elements: [
        ...nodes.map((n) => {
          const { color } = KINDS[level[n.id]];
          return { data: { id: n.id, layer: n.layer, level: level[n.id], color, icon: bank(color), size: 50 + Math.min(degree[n.id] || 0, 8) * 4 } };
        }),
        ...pairs.map((p) => ({
          data: { id: `link|${p.key}`, key: p.key, source: p.source, target: p.target, label: p.list.length > 1 ? `${money(p.total)} (${p.list.length})` : money(p.total) },
          classes: level[p.source] === 'HIGH' || level[p.target] === 'HIGH' ? 'high' : '',
        })),
      ],
      style: STYLE,
      minZoom: 0.15,
      maxZoom: 3,
    });
    arrange(graph);
    graph.nodes().addClass('glow');
    fit(graph);
    graph.on('tap', (e) => { if (e.target === graph) handlers.current.onClear(); });
    graph.on('tap', 'node', (e) => handlers.current.onSelect(e.target.id()));
    graph.on('tap', 'edge', (e) => handlers.current.onLink(e.target.data('key')));
    graph.on('mouseover', 'edge', (e) => e.target.addClass('amount'));
    graph.on('mouseout', 'edge', (e) => { if (!e.target.data('pinned')) e.target.removeClass('amount'); });
    graph.on('mouseover', 'node, edge', () => { box.current.style.cursor = 'pointer'; });
    graph.on('mouseout', 'node, edge', () => { box.current.style.cursor = ''; });
    cy.current = graph;
    const sizeNow = () => ({ w: box.current.clientWidth, h: box.current.clientHeight });
    let size = sizeNow();
    const watch = new ResizeObserver(() => {
      const now = sizeNow();
      if (!now.w || !now.h || (now.w === size.w && now.h === size.h)) return;
      follow(graph, size, now);
      size = now;
    });
    watch.observe(box.current);
    return () => { watch.disconnect(); graph.destroy(); cy.current = null; };
  }, [key]);

  useEffect(() => {
    const g = cy.current;
    if (!g) return;
    g.batch(() => {
      g.elements().removeClass('picked suspect faded hidden nolabel amount');
      const node = !linkKey && selected ? g.getElementById(selected) : g.collection();
      const link = linkKey ? g.getElementById(`link|${linkKey}`) : g.collection();
      node.addClass('picked');
      if (suspect) g.getElementById(suspect).addClass('suspect');
      link.addClass('picked');
      if (links === 'none') g.edges().addClass('hidden');
      if (links === 'high') g.edges().not('.high').addClass('hidden');
      if (node.length && links === 'in') g.edges().difference(node.incomers('edge')).addClass('hidden');
      if (node.length && links === 'out') g.edges().difference(node.outgoers('edge')).addClass('hidden');
      if (node.length && links === 'both') g.edges().difference(node.connectedEdges()).addClass('hidden');
      if (risk) {
        const off = g.nodes().filter((n) => n.data('level') !== risk);
        off.addClass('faded');
        g.edges().filter((e) => e.source().hasClass('faded') && e.target().hasClass('faded')).addClass('faded');
      }
      if (labels === 'none') g.nodes().addClass('nolabel');
      const pinned = labels === 'all' ? g.edges() : labels === 'key' ? (node.length || link.length ? node.connectedEdges().union(link) : g.edges('.high')) : g.collection();
      g.edges().data('pinned', false);
      pinned.data('pinned', true).addClass('amount');
    });
  }, [key, selected, suspect, linkKey, risk, links, labels]);

  return <div ref={box} className="net-canvas" role="img" aria-label="Network of accounts and the money moved between them" />;
}
