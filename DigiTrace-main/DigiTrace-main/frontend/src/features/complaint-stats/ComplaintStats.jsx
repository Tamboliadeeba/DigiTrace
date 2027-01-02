import './complaint-stats.css';

const ITEMS = [
  ['submitted', 'Submitted', '#2563eb'],
  ['underReview', 'Under review', '#d97706'],
  ['resolved', 'Resolved', '#16a34a'],
  ['rejected', 'Rejected', '#dc2626'],
];

// stats: the dashboard API response. Give your own card class to match your design.
export default function ComplaintStats({ stats, cardClassName = 'cs-card' }) {
  if (!stats) return <p>Loading complaint statistics…</p>;
  if (ITEMS.some(([key]) => typeof stats[key] !== 'number')) {
    return <p role="alert">Complaint statistics are unavailable.</p>;
  }
  const total = stats.totalComplaints;
  return (
    <div className="cs">
      <div className="cs-cards">
        <div className={cardClassName}><span>Total complaints</span><strong>{total}</strong></div>
        {ITEMS.map(([key, label]) => (
          <div key={key} className={cardClassName}><span>{label}</span><strong>{stats[key]}</strong></div>
        ))}
      </div>
      {total === 0 ? <p>No complaints yet.</p> : ITEMS.map(([key, label, color]) => (
        <div key={key} className="cs-bar">
          <span>{label}</span>
          <div><i style={{ width: `${(stats[key] / total) * 100}%`, background: color }} /></div>
          <span>{stats[key]}</span>
        </div>
      ))}
    </div>
  );
}
