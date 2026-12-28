import { ArrowLeftRight, Flag, IndianRupee, TriangleAlert } from 'lucide-react';
import { compactMoney, count, money } from '../utils/format';

// Decorative only: it is not a data series.
const Spark = () => (
  <svg className="dt-spark" viewBox="0 0 120 50" aria-hidden="true">
    <path d="M0 46 L18 36 L30 40 L48 26 L64 30 L80 18 L94 22 L120 2" />
  </svg>
);

export default function TransactionStatistics({ total, flagged, amount, highRisk, loading }) {
  const cards = [
    { label: 'Total Transactions', value: count(total), Icon: ArrowLeftRight },
    { label: 'Flagged Accounts', value: count(flagged), Icon: Flag },
    { label: 'Total Transaction Amount', value: compactMoney(amount), title: money(amount), Icon: IndianRupee, gold: true },
    { label: 'High-Risk Accounts', value: count(highRisk), Icon: TriangleAlert, gold: true, goldSpark: true },
  ];
  return (
    <section className="dt-stats">
      {cards.map(({ label, value, title, Icon, gold, goldSpark }) => (
        <div key={label} className={`dt-card dt-stat ${goldSpark ? 'gold' : ''}`}>
          <Icon size={46} strokeWidth={1.8} className={gold ? 'dt-gold' : 'dt-cyan'} />
          <div>
            <strong title={title}>{loading ? <span className="dt-skeleton" /> : value}</strong>
            <span>{label}</span>
            {!loading && value === '—' && <small>Unavailable</small>}
          </div>
          <Spark />
        </div>
      ))}
    </section>
  );
}
