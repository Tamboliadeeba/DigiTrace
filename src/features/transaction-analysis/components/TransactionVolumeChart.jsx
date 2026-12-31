import { ChartPie } from 'lucide-react';
import CardHeader from './CardHeader';
import { volumeBuckets } from '../utils/transactions';
import { axisNumber, money, shortDay } from '../utils/format';

const monthLabel = (k) =>
  new Date(`${k}-01T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', month: 'short', year: '2-digit' });

export default function TransactionVolumeChart({ edges, emptyText }) {
  const { unit, buckets } = volumeBuckets(edges);
  const max = Math.max(1, ...buckets.map((b) => b.amount));
  const slot = 270 / Math.max(1, buckets.length);
  const label = (k) => (unit === 'month' ? monthLabel(k) : shortDay(k));
  const skip = buckets.length > 6 ? 2 : 1;

  return (
    <section className="dt-card">
      <CardHeader Icon={ChartPie} title="Transaction Volume Analysis" />
      {!buckets.length ? <div className="dt-empty small">{emptyText}</div> : (
        <>
          <svg viewBox="0 0 320 130" className="dt-chart" role="img" aria-label={`Transaction amount per ${unit}`}>
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1="44" x2="316" y1={104 - f * 92} y2={104 - f * 92} className="grid" />
                <text x="38" y={108 - f * 92} textAnchor="end">₹{axisNumber(max * f)}</text>
              </g>
            ))}
            {buckets.map((b, i) => (
              <g key={b.key}>
                <rect className="bar" x={46 + i * slot + slot * 0.22} width={slot * 0.56}
                  y={104 - (b.amount / max) * 92} height={(b.amount / max) * 92} rx="2">
                  <title>{`${unit === 'week' ? 'Week of ' : ''}${label(b.key)}: ${money(b.amount)}`}</title>
                </rect>
                {(buckets.length - 1 - i) % skip === 0 && (
                  <text x={46 + i * slot + slot / 2} y="122" textAnchor="middle">{label(b.key)}</text>
                )}
              </g>
            ))}
          </svg>
          <p className="dt-caption">Amount (₹) per {unit}{buckets.length === 10 ? ', latest 10' : ''}</p>
        </>
      )}
    </section>
  );
}
