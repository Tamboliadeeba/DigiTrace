export const LEVELS = ['HIGH', 'MEDIUM', 'LOW'];
export const COLOR = { HIGH: '#F5C84C', MEDIUM: '#27C5F5', LOW: '#A9D8FF' };

export function Donut({ counts, total, onPick }) {
  let start = 0;
  const pct = (l) => (total ? Math.round((counts[l] / total) * 100) : 0);
  return (
    <div className="donut">
      <svg viewBox="0 0 120 120" role="img" aria-label="Risk distribution">
        <circle cx="60" cy="60" r="46" fill="none" stroke="#1769AA" strokeWidth="20" opacity=".3" />
        {LEVELS.map((l) => {
          const size = total ? (counts[l] / total) * 100 : 0;
          const offset = -start;
          start += size;
          return size > 0 && (
            <circle key={l} cx="60" cy="60" r="46" fill="none" stroke={COLOR[l]} strokeWidth="20" pathLength="100"
              strokeDasharray={`${size} ${100 - size}`} strokeDashoffset={offset} transform="rotate(-90 60 60)" onClick={() => onPick(l)}>
              <title>{`${l}: ${counts[l]} (${pct(l)}%)`}</title>
            </circle>
          );
        })}
        <text x="60" y="58" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="700">{total}</text>
        <text x="60" y="73" textAnchor="middle" fill="#A9D8FF" fontSize="9">accounts</text>
      </svg>
      <div>{LEVELS.map((l) => <button key={l} onClick={() => onPick(l)}><i style={{ background: COLOR[l] }} />{l}<b>{counts[l]} · {pct(l)}%</b></button>)}</div>
    </div>
  );
}

export function Gauge({ detail }) {
  const arc = 'M20 110A90 90 0 0 1 200 110';
  return (
    <div className="gauge">
      <svg viewBox="0 0 220 125" role="img" aria-label={`Risk score ${detail.riskScore} out of 100`}>
        {[[0, 40, 'LOW'], [40, 30, 'MEDIUM'], [70, 30, 'HIGH']].map(([from, size, l]) => (
          <path key={l} d={arc} fill="none" stroke={COLOR[l]} strokeWidth="18" pathLength="100" strokeDasharray={`0 ${from} ${size} 100`} />
        ))}
        <path className="needle" d="M110 110V38" stroke="#FFFFFF" strokeWidth="3" style={{ transform: `rotate(${detail.riskScore * 1.8 - 90}deg)` }} />
        <circle cx="110" cy="110" r="6" fill="#FFFFFF" />
      </svg>
      <p className="score"><strong>{detail.riskScore}</strong> / 100</p>
      <span className={`pill ${detail.riskLevel}`}>{detail.riskLevel} RISK</span>
      <p>Account Reference: <b>{detail.accountId}</b></p>
    </div>
  );
}
