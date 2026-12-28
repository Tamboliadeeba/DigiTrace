import { useState } from 'react';
import { ChartColumn } from 'lucide-react';
import CardHeader from './CardHeader';
import { getPrefs } from '../../shared/preferences';
import { dailySeries, latestDay } from '../utils/transactions';
import { axisNumber, count, money, shortDay } from '../utils/format';

const W = 760, H = 250, L = 52, R = 42, T = 12, B = 30;
const nice = (v) => {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v / 4));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * p * 4 >= v) * p;
  return step * 4;
};

export default function TransactionActivityChart({ edges, risks, emptyText }) {
  const [days, setDays] = useState(() => getPrefs().dateRange);
  const [hover, setHover] = useState(null);
  const end = latestDay(edges);
  const points = dailySeries(edges, risks, days, end);
  const hasData = points.some((p) => p.count);

  const maxAmount = nice(Math.max(0, ...points.map((p) => p.amount)));
  const maxCount = Math.ceil(Math.max(4, ...points.map((p) => p.count)) / 4) * 4;
  const x = (i) => L + (i * (W - L - R)) / Math.max(1, points.length - 1);
  const y = (v, max) => T + (1 - v / max) * (H - T - B);
  const line = (key, max) => points.map((p, i) => `${x(i)},${y(p[key], max)}`).join(' ');
  const every = Math.ceil(points.length / 6);
  const tip = hover != null ? points[hover] : null;
  const SERIES = [
    ['amount', 'Transaction volume (₹)', maxAmount, 's-cyan'],
    ['count', 'Transaction count', maxCount, 's-light'],
    ['high', '₹ linked to HIGH-risk accounts', maxAmount, 's-gold'],
  ];

  return (
    <section className="dt-card dt-activity">
      <CardHeader Icon={ChartColumn} title="Transaction Activity Overview">
        {[7, 30, 90].map((d) => (
          <button key={d} className={`dt-range ${days === d ? 'active' : ''}`} aria-pressed={days === d}
            onClick={() => { setDays(d); setHover(null); }}>{d} Days</button>
        ))}
      </CardHeader>
      {!hasData ? <div className="dt-empty">{emptyText}</div> : (
        <>
          <div className="dt-legend">
            {SERIES.map(([key, label, , cls]) => <span key={key}><i className={cls} />{label}</span>)}
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="dt-chart" role="img"
            aria-label={`Daily transaction activity for ${days} days`} onMouseLeave={() => setHover(null)}>
            {[0, 1, 2, 3, 4].map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={y(t, 4)} y2={y(t, 4)} className="grid" />
                <text x={L - 8} y={y(t, 4) + 4} textAnchor="end">₹{axisNumber((maxAmount * t) / 4)}</text>
                <text x={W - R + 8} y={y(t, 4) + 4}>{(maxCount * t) / 4}</text>
              </g>
            ))}
            {points.map((p, i) => (points.length - 1 - i) % every === 0 && (
              <text key={p.key} x={x(i)} y={H - 8} textAnchor="middle">{shortDay(p.key)}</text>
            ))}
            <polygon className="area" points={`${L},${y(0, 1)} ${line('amount', maxAmount)} ${x(points.length - 1)},${y(0, 1)}`} />
            {SERIES.map(([key, , max, cls]) => (
              <g key={key} className={cls}>
                <polyline points={line(key, max)} />
                {points.length <= 31 && points.map((p, i) => <circle key={p.key} cx={x(i)} cy={y(p[key], max)} r="3.5" />)}
              </g>
            ))}
            {tip && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="cursor" />}
            {points.map((p, i) => (
              <rect key={p.key} x={x(i) - (W - L - R) / points.length / 2} y={T} width={(W - L - R) / points.length}
                height={H - T - B} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
            ))}
          </svg>
          <p className="dt-caption">
            {tip
              ? `${shortDay(tip.key)}: ${count(tip.count)} transactions · ${money(tip.amount)} · ${money(tip.high)} HIGH-linked`
              : `${days} days ending ${shortDay(end)}, the latest date in the filtered data.`}
          </p>
        </>
      )}
    </section>
  );
}
