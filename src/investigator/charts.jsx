import { useId } from 'react';
import { LAND } from '../components/NotificationParts.jsx';

// Smooth curve through the points.
const smooth = (pts) => pts.reduce((d, [x, y], i) => {
  if (!i) return `M${x} ${y}`;
  const [px, py] = pts[i - 1];
  const mid = (px + x) / 2;
  return `${d}C${mid} ${py} ${mid} ${y} ${x} ${y}`;
}, '');

export function LineChart({ data }) {
  const first = data[0][0];
  const last = data[data.length - 1][0];
  const x = (day) => 46 + ((day - first) / (last - first)) * 640;
  const y = (v) => 164 - v * 3.8;
  const ticks = [first, first + 7, first + 14, first + 21, last].filter((d, i, a) => d <= last && a.indexOf(d) === i);
  return (
    <svg className="line-chart" viewBox="0 0 700 188" role="img" aria-label="Total and high risk cases by day">
      <defs>
        {[['fc', '#27C5F5'], ['fg', '#F5C84C']].map(([id, c]) => (
          <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c} stopOpacity=".35" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {[0, 10, 20, 30, 40].map((v) => (
        <g key={v}>
          <line x1="46" x2="690" y1={y(v)} y2={y(v)} stroke="#1769AA" strokeOpacity=".6" />
          <text x="28" y={y(v) + 4} textAnchor="end">{v}</text>
        </g>
      ))}
      {ticks.map((d) => <text key={d} x={x(d)} y="184" textAnchor={d === last ? 'end' : 'middle'}>Dec {d}</text>)}
      {[[1, '#27C5F5', 'fc'], [2, '#F5C84C', 'fg']].map(([col, color, fill]) => {
        const pts = data.map((row) => [x(row[0]), y(row[col])]);
        return (
          <g key={col}>
            <path d={`${smooth(pts)}L${x(last)} ${y(0)}L${x(first)} ${y(0)}Z`} fill={`url(#${fill})`} />
            <path d={smooth(pts)} fill="none" stroke={color} strokeWidth="2.5"
              style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
            {pts.map(([px, py], i) => (
              <circle key={i} cx={px} cy={py} r="4" fill={color}>
                <title>Dec {data[i][0]}: {data[i][col]}</title>
              </circle>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export function Doughnut({ data }) {
  let start = 0;
  return (
    <svg className="doughnut" viewBox="0 0 200 200" role="img"
      aria-label={data.map((d) => `${d.label} ${d.value}%`).join(', ')}>
      {data.map((d) => {
        const offset = -start;
        start += d.value;
        return (
          <circle key={d.label} cx="100" cy="100" r="76" fill="none" stroke={d.color} strokeWidth="30"
            pathLength="100" strokeDasharray={`${d.value - 0.4} ${100 - d.value + 0.4}`} strokeDashoffset={offset}
            transform="rotate(-90 100 100)" />
        );
      })}
      <text x="100" y="98" className="big">{data[0].value}%</text>
      <text x="100" y="119">High / Medium</text>
      <text x="100" y="135">Risk</text>
    </svg>
  );
}

export const Spark = ({ color }) => (
  <svg className="spark" viewBox="0 0 150 60" aria-hidden="true">
    <path d="M2 58l18-12 14 4 18-14 18 3 16-12 18 4 20-14 14-6 12-9" fill="none" stroke={color} strokeWidth="2.5" />
  </svg>
);

export function WorldMap({ className, markers = false }) {
  const dots = useId(); // unique per map, so a hidden map cannot blank a visible one
  return (
    <svg className={className} viewBox="0 0 470 170" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <pattern id={dots} width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.5" fill="#1769AA" />
        </pattern>
      </defs>
      {LAND.map((d) => <path key={d} d={d} fill={`url(#${dots})`} />)}
      <path d="M70 50Q180 0 320 60M320 60Q370 20 420 115M130 115Q220 60 320 60" fill="none" stroke="#27C5F5"
        opacity=".6" />
      {markers && [[70, 50], [130, 115], [240, 45], [320, 60], [350, 75], [420, 115]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="4" fill={x === 320 ? '#F5C84C' : '#A9D8FF'} />
      ))}
    </svg>
  );
}
