// The money-flow graph used by Network Visualization and Case Details.
import { useEffect, useMemo, useRef } from 'react';
import cytoscape from 'cytoscape';
import { money } from '../../format.js';

const NODE = { HIGH: '#F5C84C', MEDIUM: '#27C5F5', LOW: '#1769AA' };

export default function NetworkGraph({ cy, nodes, edges, selected, suspect, onSelect, onEdge, risk = '', links = 'all', labels = 'ids' }) {
  const box = useRef(null);
  const own = useRef(null);
  const ref = cy || own;
  const handlers = useRef({});
  handlers.current = { onSelect, onEdge };
  const key = useMemo(() => JSON.stringify([nodes, edges]), [nodes, edges]);

  useEffect(() => {
    const graph = cytoscape({
      container: box.current,
      elements: [...nodes.map((n) => ({ data: { id: n.id, color: NODE[n.riskLevel] || '#A9D8FF', level: n.riskLevel } })),
        ...edges.map((e) => ({ data: { id: `e-${e.id}`, ref: e.id, source: e.source, target: e.target, amount: money(e.amount) } }))],
      style: [
        { selector: 'node', style: { 'background-color': '#0B2345', 'border-width': 4, 'border-color': 'data(color)', width: 46, height: 46, color: '#fff', 'font-size': 12, 'text-valign': 'bottom', 'text-margin-y': 6, label: 'data(id)' } },
        { selector: 'edge', style: { width: 1.5, 'line-color': '#27C5F5', 'target-arrow-color': '#27C5F5', 'target-arrow-shape': 'triangle', 'curve-style': 'bezier', 'font-size': 10, color: '#A9D8FF' } },
        { selector: 'node.nolabel', style: { label: '' } },
        { selector: 'edge.amounts', style: { label: 'data(amount)' } },
        { selector: '.picked', style: { width: 66, height: 66, 'background-color': '#1769AA' } },
        { selector: '.suspect', style: { width: 72, height: 72, 'background-color': '#F5C84C', 'border-color': '#fff', shape: 'diamond' } },
        { selector: 'edge:selected', style: { width: 4, 'line-color': '#F5C84C', 'target-arrow-color': '#F5C84C' } },
        { selector: '.faded', style: { opacity: 0.15 } },
        { selector: '.hidden', style: { display: 'none' } },
      ],
      layout: { name: 'cose', animate: false, padding: 40, nodeRepulsion: () => 12000 },
      wheelSensitivity: 0.2,
    });
    graph.on('tap', 'node', (e) => handlers.current.onSelect?.(e.target.id()));
    graph.on('tap', 'edge', (e) => handlers.current.onEdge?.(e.target.data('ref')));
    ref.current = graph;
    return () => graph.destroy();
  }, [key]);

  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    g.elements().removeClass('picked suspect faded hidden nolabel amounts');
    if (labels === 'none') g.nodes().addClass('nolabel');
    if (labels === 'all') g.edges().addClass('amounts');
    if (risk) g.nodes().filter((n) => n.data('level') !== risk).addClass('faded');
    const node = selected && g.getElementById(selected);
    node?.addClass('picked');
    if (suspect) g.getElementById(suspect).addClass('suspect');
    if (links === 'none') g.edges().addClass('hidden');
    if (node && links === 'in') g.edges().difference(node.incomers('edge')).addClass('hidden');
    if (node && links === 'out') g.edges().difference(node.outgoers('edge')).addClass('hidden');
  }, [key, selected, suspect, risk, links, labels]);

  return <div ref={box} className="graph" />;
}
