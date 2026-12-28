export default function ComplaintHeader() {
  const dots = [];
  for (let x = 0; x < 300; x += 7)
    for (let y = 10; y < 100; y += 7)
      if (Math.sin(x / 23) + Math.cos(y / 13) > 0.25) dots.push(<circle key={`${x}-${y}`} cx={x} cy={y} r="1.300" />);
  return (
    <div className="banner">
      <svg width="64" height="70" viewBox="0 0 64 70" fill="none" aria-hidden="true">
        <path d="M6 4h30l14 14v46H6zM36 4v14h14M15 30h24M15 40h24M15 50h14" stroke="var(--cyan)" strokeWidth="3.500" />
        <circle cx="48" cy="54" r="13" fill="var(--gold)" />
        <path d="M48 46v10M48 60v2" stroke="var(--navy)" strokeWidth="3.500" />
      </svg>
      <div className="banner-text">
        <h1>Submit a <em>Complaint</em></h1>
        <p>Provide details about the suspicious transaction to report a financial fraud incident.</p>
      </div>
      <svg className="banner-art" viewBox="0 0 320 110" aria-hidden="true">
        <g fill="var(--royal)">{dots}</g>
        <path d="M205 8l45 16v30c0 25-20 43-45 52-25-9-45-27-45-52V24z" fill="var(--midnight)" stroke="var(--cyan)" strokeWidth="3" />
        <g fill="none" stroke="var(--lightblue)" strokeWidth="2" strokeLinecap="round">
          {[8, 15, 22].map((r) => <path key={r} d={`M${205 - r} ${58 + r / 2}V54a${r} ${r} 0 01${2 * r} 0v${r / 2}`} />)}
          <path d="M205 54v18" />
        </g>
        <path d="M120 70C150 110 270 95 305 40" fill="none" stroke="var(--cyan)" strokeWidth="2" />
        <circle cx="305" cy="40" r="4" fill="var(--gold)" />
      </svg>
    </div>
  );
}
