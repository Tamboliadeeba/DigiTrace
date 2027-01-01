export function Network({ className }) {
  const nodes = [[30,40],[140,20],[105,95],[210,120],[55,160],[170,190]];
  const links = [[0,1],[0,2],[1,2],[2,3],[2,4],[3,5],[4,5]];
  return (
    <svg className={className} viewBox="0 0 240 220" aria-hidden="true" fill="none" stroke="#27C5F5">
      {links.map(([a, b]) => (
        <path key={`${a}${b}`} d={`M${nodes[a]} Q${nodes[a][0]} ${nodes[b][1]} ${nodes[b]}`} />
      ))}
      {nodes.map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="14" fill="#0B2345" />
          <circle cy="-3" r="4" fill="#A9D8FF" stroke="none" />
          <path d="M-7 8q7-12 14 0z" fill="#A9D8FF" stroke="none" />
        </g>
      ))}
    </svg>
  );
}
export function Bank({ className }) {
  return (
    <svg className={className} viewBox="0 0 200 160" aria-hidden="true" fill="none" stroke="#A9D8FF" strokeWidth="2">
      <path d="M10 55L100 10l90 45zM20 65h160M20 135h160M8 150h184M35 70v60M50 70v60M75 70v60M90 70v60M115 70v60M130 70v60M155 70v60M170 70v60" />
    </svg>
  );
}
export function Fingerprint({ className }) {
  return (
    <svg className={className} viewBox="0 0 200 200" aria-hidden="true" fill="none" stroke="#27C5F5" strokeWidth="3" strokeLinecap="round">
      {[18, 32, 46, 60, 74, 88].map((r, i) => (
        <ellipse key={r} cx="100" cy="100" rx={r * 0.8} ry={r} strokeDasharray={`${r * 3} ${12 + i * 3}`} />
      ))}
    </svg>
  );
}
export function Chart({ className }) {
  return (
    <svg className={className} viewBox="0 0 200 120" aria-hidden="true" stroke="#27C5F5" strokeWidth="9">
      {[30, 45, 38, 62, 50, 78, 66, 95, 84, 110].map((h, i) => (
        <path key={i} d={`M${10 + i * 20} 120v-${h}`} />
      ))}
    </svg>
  );
}
export function Laptop({ className }) {
  return (
    <svg className={className} viewBox="0 0 200 130" aria-hidden="true" fill="none" stroke="#A9D8FF" strokeWidth="3">
      <path d="M35 10h130v95H35zM10 118h180M85 55h30v24H85zM90 55V45a10 10 0 0 1 20 0v10" />
    </svg>
  );
}
