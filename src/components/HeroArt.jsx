// Banner illustration: network, shield, fingerprint, gold orbit and bank building.
const NODES = [[30,70],[95,38],[150,105],[215,55],[300,30],[370,95],[455,48],[540,100],[620,40],
  [70,235],[180,262],[260,225],[470,240],[560,205],[655,255]];
const LINKS = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[9,10],[10,11],[12,13],[13,14],[2,11],[5,12]];
const RIDGES = [8, 16, 24, 32, 40];

export default function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 700 300" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <g stroke="#1769AA" strokeWidth="1" opacity="0.8">
        {LINKS.map(([a, b]) => (
          <line key={`${a}-${b}`} x1={NODES[a][0]} y1={NODES[a][1]} x2={NODES[b][0]} y2={NODES[b][1]} />
        ))}
      </g>
      {NODES.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="#27C5F5" />)}
      {Array.from({ length: 14 }, (_, i) => (
        <rect key={i} x={40 + i * 20} y={292 - ((i * 13) % 34)} width="8" height={((i * 13) % 34) + 8}
          fill="#1769AA" opacity="0.5" />
      ))}

      {/* bank */}
      <g fill="none" stroke="#27C5F5" strokeWidth="2.5" opacity="0.65">
        <path d="M535 110L615 58l80 52zM545 122h140M548 232h135M535 248h160" />
        {[558, 588, 628, 660].map((x) => <path key={x} d={`M${x} 130v94M${x + 12} 130v94`} />)}
      </g>

      {/* shield */}
      <path d="M340 40l90 30v75c0 60-40 100-90 122-50-22-90-62-90-122V70z"
        fill="#0B2345" stroke="#27C5F5" strokeWidth="6" />
      <path d="M340 55l76 25v65c0 50-33 85-76 106-43-21-76-56-76-106V80z"
        fill="none" stroke="#A9D8FF" strokeWidth="1.5" />
      <g fill="none" stroke="#27C5F5" strokeWidth="3.5" strokeLinecap="round">
        {RIDGES.map((r) => (
          <path key={r} d={`M${340 - r} ${158 + r * 0.7}V145a${r} ${r} 0 01${r * 2} 0v${8 + (r % 16)}`} />
        ))}
        <path d="M340 145v30" />
      </g>

      {/* orbit */}
      <ellipse cx="340" cy="162" rx="200" ry="46" fill="none" stroke="#F5C84C" strokeWidth="2.5"
        transform="rotate(-14 340 162)" />
      <ellipse cx="340" cy="162" rx="212" ry="56" fill="none" stroke="#27C5F5" strokeWidth="1.5" opacity="0.7"
        transform="rotate(-14 340 162)" />
      <circle cx="534" cy="114" r="6" fill="#F5C84C" />
    </svg>
  );
}
