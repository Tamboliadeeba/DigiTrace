import React from 'react';
import Icon from './Icon';

// Decorative dotted world map built from coarse land ellipses.
const LAND = [[45,30,30,16],[62,52,13,12],[80,82,12,24],[150,30,18,10],[158,66,20,26],[215,32,45,20],[205,60,9,11],[245,62,14,8],[262,95,17,11],[95,12,12,7]];
const DOTS = [];
for (let x = 0; x < 300; x += 5) for (let y = 0; y < 115; y += 5)
  if (LAND.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)) DOTS.push([x, y]);

export function HeroArt() {
  return (
    <svg className="mdd-hero-art" viewBox="0 0 560 115" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g fill="#27C5F5" opacity=".28">{DOTS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x * 1.7} cy={y} r="1.3" />)}</g>
      <g stroke="#A9D8FF" strokeWidth=".6" fill="none" opacity=".4">
        <path d="M20 80L95 45 170 70 250 22 330 60 420 30 540 72M95 45L250 22M170 70L330 60M420 30L470 95 540 72" />
        {[[20,80],[95,45],[170,70],[250,22],[330,60],[420,30],[470,95],[540,72]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.5" fill="#27C5F5" />)}
      </g>
      <ellipse cx="370" cy="66" rx="112" ry="20" fill="none" stroke="#27C5F5" strokeWidth="1.5" opacity=".8" transform="rotate(-7 370 66)" />
      <path d="M370 3l48 16v34c0 27-20 45-48 55-28-10-48-28-48-55V19z" fill="#0B2345" stroke="#27C5F5" strokeWidth="3.5" />
      <path d="M370 13l38 13v27c0 21-15 36-38 45-23-9-38-24-38-45V26z" fill="#1769AA" opacity=".55" />
      <g fill="none" stroke="#A9D8FF" strokeWidth="2.200" strokeLinecap="round">
        <path d="M350 48c4-16 36-16 40 0M346 62c0-22 6-25 24-25s24 9 24 23M355 73c-3-8-3-28 15-28 20 0 14 22 18 27M363 78c-4-9-7-25 7-25 12 0 4 18 14 27M372 62c1 9 3 13 7 17" />
      </g>
    </svg>
  );
}

export default function MuleDetectionHero({ onRun, processing }) {
  return (
    <section className="mdd-hero">
      <div className="mdd-hero-icon"><Icon name="users" size={66} /></div>
      <div className="mdd-hero-text">
        <h1>Mule Account <em>Detection</em></h1>
        <p>Identify potentially suspicious accounts using AI-powered behavioural analysis and transaction patterns.</p>
      </div>
      <HeroArt />
      <button className="mdd-btn mdd-run" onClick={onRun} disabled={processing}>
        {processing ? <span className="mdd-spin" /> : <Icon name="play" size={18} />}
        {processing ? 'Analysing…' : 'Run Detection Analysis'}
      </button>
    </section>
  );
}
