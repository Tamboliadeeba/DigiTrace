import { useEffect, useState } from 'react';
import { Card, Icon, useApi } from '../components/ui.jsx';
import { dashboardService } from '../services/dataServices.js';
import { Doughnut, LineChart, Spark, WorldMap } from './charts.jsx';
import { activity, networks, risk, stats, trend } from './sampleData.js';

function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

// The only dashboard numbers the contract provides for investigators.
function LiveCounts() {
  const { data, error, loading } = useApi((s) => dashboardService.get(s));
  return (
    <p className="live">
      {loading ? 'Loading live counts…' : error ? `Live counts unavailable: ${error}` : (
        <>Live: <b>{data.openCases}</b> open cases · <b>{data.newComplaints}</b> new complaints ·{' '}
          <b>{data.highRiskAccounts}</b> high-risk accounts</>
      )}
    </p>
  );
}

function Banner() {
  const now = useClock();
  return (
    <section className="inv-banner">
      <WorldMap className="inv-banner-map" />
      <div className="inv-banner-text">
        <h2>Investigation <span>Overview</span></h2>
        <p>Monitor suspicious financial activities, analyse connected accounts and uncover complex money trails.</p>
        <LiveCounts />
      </div>
      <svg className="inv-shield" viewBox="0 0 220 150" aria-hidden="true">
        <path d="M110 10l55 17v45c0 34-23 56-55 68-32-12-55-34-55-68V27z" fill="#0B2345" stroke="#27C5F5"
          strokeWidth="5" />
        <g fill="none" stroke="#27C5F5" strokeWidth="2.5" strokeLinecap="round">
          {[6, 12, 18, 24, 30].map((r) => (
            <path key={r} d={`M${110 - r} ${76 + r * 0.6}V68a${r} ${r} 0 01${r * 2} 0v${6 + (r % 12)}`} />
          ))}
        </g>
        <ellipse cx="110" cy="80" rx="105" ry="24" fill="none" stroke="#27C5F5" strokeWidth="1.5"
          transform="rotate(-12 110 80)" />
        <circle cx="212" cy="58" r="4" fill="#A9D8FF" />
      </svg>
      <div className="inv-date">
        <Icon name="calendar" size={30} />
        <div>
          <strong>{now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</strong>
          <span>
            {now.toLocaleDateString('en-GB', { weekday: 'short' })},{' '}
            {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </div>
    </section>
  );
}

export default function InvestigatorOverview() {
  const [days, setDays] = useState(30);
  const data = days === 30 ? trend : trend.filter(([d]) => d >= 20);
  return (
    <>
      <Banner />
      <p className="sample-note">The cards and charts below show sample data.</p>

      <div className="inv-stats">
        {stats.map((s) => (
          <section key={s.label} className={`inv-stat ${s.gold ? 'gold' : ''}`}>
            <Icon name={s.icon} size={48} />
            <div>
              <strong>{s.value}</strong>
              <span>{s.label}</span>
              <small>↑ +{s.change}%</small>
            </div>
            <Spark color={s.gold ? '#F5C84C' : '#27C5F5'} />
          </section>
        ))}
      </div>

      <div className="inv-row charts">
        <section className="card">
          <header className="card-head">
            <Icon name="chart" size={30} />
            <h2>Case Analytics</h2>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Time range">
              <option value={30}>Last 30 Days</option>
              <option value={7}>Last 7 Days</option>
            </select>
          </header>
          <div className="legend-line">
            <span><i className="c" /> Total Cases</span><span><i className="g" /> High Risk</span>
          </div>
          <LineChart data={data} />
        </section>
        <Card icon="pie" title="Risk Distribution">
          <div className="risk">
            <Doughnut data={risk} />
            <ul>
              {risk.map((r) => (
                <li key={r.label}><i style={{ background: r.color }} />{r.label}<b>{r.value}%</b></li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <div className="inv-row lower">
        <Card icon="bolt" title="Recent Activity" link="View All" to="#/investigator/alerts" className="activity">
          <ul>
            {activity.map(([time, text]) => <li key={time}><time>{time}</time><span>{text}</span></li>)}
          </ul>
        </Card>
        <Card icon="network" title="Top Suspicious Networks" link="View Details" to="#/investigator/network">
          <div className="networks">
            <WorldMap className="net-map" markers />
            <ul>
              {networks.map(([city, pct], i) => (
                <li key={city}>
                  <span>{city}</span><b>{pct}%</b>
                  <div><div style={{ width: `${pct * 3.2}%` }} className={i ? '' : 'top'} /></div>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>
    </>
  );
}
