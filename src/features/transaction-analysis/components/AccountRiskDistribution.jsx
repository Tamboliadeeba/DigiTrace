import { ChartPie } from 'lucide-react';
import CardHeader from './CardHeader';
import { riskDistribution } from '../utils/transactions';
import { count } from '../utils/format';

const CLS = { LOW: 'r-low', MEDIUM: 'r-med', HIGH: 'r-high' };

export default function AccountRiskDistribution({ nodes, emptyText }) {
  const { total, unknown, items } = riskDistribution(nodes);
  let offset = 0;
  return (
    <section className="dt-card">
      <CardHeader Icon={ChartPie} title="Account Risk Distribution" />
      {!total ? <div className="dt-empty small">{nodes?.length ? 'Risk level data unavailable.' : emptyText}</div> : (
        <div className="dt-donut">
          <svg viewBox="0 0 42 42" role="img" aria-label="Account risk distribution">
            {items.map(({ level, percent }) => {
              const dash = <circle key={level} className={CLS[level]} cx="21" cy="21" r="15.9155"
                strokeDasharray={`${percent} ${100 - percent}`} strokeDashoffset={25 - offset} />;
              offset += percent;
              return dash;
            })}
            <text x="21" y="21.5" textAnchor="middle" className="big">{count(total)}</text>
            <text x="21" y="26" textAnchor="middle" className="sm">accounts</text>
          </svg>
          <ul>
            {items.map(({ level, count: n, percent }) => (
              <li key={level}><i className={CLS[level]} />{level}<b>{percent.toFixed(1)}%</b><span>({count(n)})</span></li>
            ))}
            {unknown > 0 && <li className="dt-muted">{unknown} without a risk level</li>}
          </ul>
        </div>
      )}
    </section>
  );
}
