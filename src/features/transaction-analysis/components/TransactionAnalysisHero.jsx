import { ChartColumn, ChevronRight, House, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../config';

// Rough continent blobs [cx, cy, rx, ry], filled with a dot grid to make the map texture.
const LAND = [[60, 30, 48, 22], [95, 72, 18, 30], [190, 28, 26, 14], [200, 66, 26, 28], [275, 32, 66, 26], [320, 88, 24, 13]];
const DOTS = [];
for (let x = 0; x < 360; x += 5) {
  for (let y = 0; y < 110; y += 5) {
    if (LAND.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1)) DOTS.push([x, y]);
  }
}
const NET = [[10, 84], [70, 46], [120, 92], [170, 40], [235, 74], [300, 22], [352, 66]];

export function HeroArt() {
  return (
    <svg className="dt-hero-art" viewBox="0 0 520 110" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      {DOTS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" className="art-dot" />)}
      <polyline points={NET.map((p) => p.join(',')).join(' ')} className="art-line" />
      {NET.map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.5" className="art-node" />)}
      <g transform="translate(428 55)">
        <ellipse rx="78" ry="20" transform="rotate(-10)" className="art-orbit" />
        <path d="M0 -48 L38 -34 V4 C38 28 20 42 0 50 C-20 42 -38 28 -38 4 V-34 Z" className="art-shield" />
        <g className="art-print">
          {[5, 10, 15, 20].map((r) => (
            <path key={r} d={`M${-r} ${r * 0.7} V0 A${r} ${r} 0 0 1 ${r} 0 V${r * 0.35}`} />
          ))}
          <path d="M0 0 V14" />
        </g>
      </g>
    </svg>
  );
}

export default function TransactionAnalysisHero() {
  return (
    <>
      <nav className="dt-breadcrumb" aria-label="Breadcrumb">
        <Link to={ROUTES.dashboard}><House size={18} /> Home</Link>
        <ChevronRight size={16} className="dt-cyan" />
        <span>Transaction Analysis</span>
      </nav>
      <section className="dt-card dt-hero">
        <div className="dt-hero-icon" aria-hidden="true">
          <Search size={68} strokeWidth={1.6} />
          <ChartColumn size={26} />
        </div>
        <div className="dt-hero-text">
          <h1>Transaction <span>Analysis</span></h1>
          <p>Analyse transaction patterns, identify unusual financial activity and examine suspicious money movements.</p>
        </div>
        <HeroArt />
      </section>
    </>
  );
}
