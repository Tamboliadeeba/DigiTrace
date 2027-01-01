// All graphics are inline SVG, coloured only with the seven palette colours (see CSS).
export function Logo() {
  return (
    <svg className="logo-mark" viewBox="0 0 110 100" aria-hidden="true">
      <path d="M28 14h30c24 0 40 15 40 36S82 86 58 86H28l10-12h20c16 0 27-10 27-24S74 26 58 26H38z" fill="var(--royal)" />
      <path d="M18 30h48v13H49v40L35 72V43H18z" fill="var(--white)" />
      <path d="M57 70v-9M65 70V54M73 70V47" stroke="var(--cyan)" strokeWidth="5" />
      <ellipse cx="55" cy="50" rx="52" ry="19" transform="rotate(-22 55 50)" fill="none" stroke="var(--gold)" strokeWidth="2.500" strokeDasharray="150 40" />
      <circle cx="101" cy="26" r="5" fill="var(--gold)" />
    </svg>
  );
}

// rough land areas as ellipses [cx, cy, rx, ry]; dots are drawn inside them
const LAND = [[120, 70, 90, 45], [170, 125, 35, 22], [215, 200, 38, 60], [385, 70, 45, 28],
  [405, 160, 55, 62], [540, 75, 120, 52], [560, 145, 30, 30], [660, 215, 45, 25]];
const DOTS = [];
for (let x = 10; x < 760; x += 9)
  for (let y = 10; y < 270; y += 9)
    if (LAND.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)) DOTS.push([x, y]);

const NODES = [[110, 75], [220, 195], [385, 65], [420, 165], [540, 90], [665, 215]];
const LINKS = [[0, 2], [0, 1], [2, 4], [2, 3], [3, 4], [4, 5], [1, 3]];

export function WorldMap() {
  return (
    <svg className="world-map" viewBox="0 0 760 270" aria-hidden="true">
      {DOTS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.700" fill="var(--royal)" />)}
      {LINKS.map(([a, b], i) => {
        const [x1, y1] = NODES[a];
        const [x2, y2] = NODES[b];
        const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 35;
        return (
          <g key={i}>
            <path d={`M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`} fill="none" stroke="var(--cyan)" strokeWidth="1.200" opacity=".7" />
            <circle className="glow-gold" cx={(x1 + 2 * mx + x2) / 4} cy={(y1 + 2 * my + y2) / 4} r="3" fill="var(--gold)" />
          </g>
        );
      })}
      {NODES.map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <circle r="13" fill="var(--navy)" stroke="var(--cyan)" strokeWidth="1.500" />
          <circle cy="-3" r="3.500" fill="var(--lightblue)" />
          <path d="M-6.500 7c1-6 12-6 13 0" fill="var(--lightblue)" />
        </g>
      ))}
    </svg>
  );
}
