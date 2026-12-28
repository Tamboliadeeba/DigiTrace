import { useState } from 'react';
import Icon from './icons.jsx';
import { Network, Bank, Fingerprint, Chart, Laptop } from './Art.jsx';
import { ROUTES } from './routes.js';

const LINKS = [['Home', 'home'], ['About', 'about'], ['How It Works', 'how'], ['Contact', 'contact']];

const PORTALS = [
  { key: 'investigator', name: 'Investigator', icon: 'search', cta: 'Continue as Investigator',
    features: [['chip', 'AI-Powered Risk Analysis'], ['network', 'Account Network Visualization'], ['report', 'Investigation Reports']] },
  { key: 'user', name: 'User', icon: 'user', cta: 'Continue as User',
    features: [['plus', 'Submit Fraud Complaints'], ['upload', 'Upload Supporting Evidence'], ['clock', 'Track Complaint Status']] },
];

function Navbar() {
  const [active, setActive] = useState('home');
  const [open, setOpen] = useState(false);
  return (
    <header className="nav">
      <a className="logo" href="#home" onClick={() => setActive('home')}>
        <svg viewBox="0 0 60 50" aria-hidden="true" fill="none">
          <path d="M14 6h16c14 0 21 8 21 19s-7 19-21 19H14" stroke="#1769AA" strokeWidth="7" />
          <path d="M14 15h24M26 15v24" stroke="#FFFFFF" strokeWidth="7" />
          <ellipse cx="30" cy="28" rx="28" ry="10" transform="rotate(-22 30 28)" stroke="#F5C84C" strokeWidth="2" />
        </svg>
        <span>Digi<b>Trace</b></span>
      </a>
      <button className="menu" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>☰</button>
      <nav className={open ? 'open' : ''}>
        {LINKS.map(([label, id]) => (
          <a key={id} href={`#${id}`} className={active === id ? 'active' : ''}
            onClick={() => { setActive(id); setOpen(false); }}>{label}</a>
        ))}
      </nav>
      <div className="secure"><Icon name="shield" />Secure Financial Intelligence Platform</div>
    </header>
  );
}

function PortalCard({ portal }) {
  return (
    <article className={`card ${portal.key}`}>
      {portal.key === 'investigator'
        ? <><Network className="art left" /><Bank className="art right" /></>
        : <><Chart className="art left" /><Laptop className="art right" /></>}
      <div className="emblem">
        <Icon name={portal.icon} />
        {portal.key === 'user' && <Icon name="shield" className="badge" />}
      </div>
      <h2>{portal.name} <b>Portal</b></h2>
      <ul>
        {portal.features.map(([icon, text]) => <li key={icon}><Icon name={icon} />{text}</li>)}
      </ul>
      <a className="cta" href={ROUTES[portal.key]}>{portal.cta} →</a>
    </article>
  );
}

export default function App() {
  return (
    <div className="page">
      <Navbar />
      <main id="home">
        <Network className="bg net-l" /><Bank className="bg bank" />
        <Network className="bg net-r" /><Fingerprint className="bg finger" /><Chart className="bg chart" />
        <section id="about" className="hero">
          <h1>
            <span>Every Transaction Leaves a <em className="cyan">Trace.</em></span>
            <span>Every Fraud Leaves a <em className="gold">Signal.</em></span>
          </h1>
          <p>Empowering individuals and financial investigators with intelligent tools to identify suspicious transactions, uncover connected mule accounts and trace fraudulent money flows.</p>
        </section>
        <section id="how" className="portals">
          {PORTALS.map((p) => <PortalCard key={p.key} portal={p} />)}
        </section>
      </main>
      <footer id="contact">
        <div><strong>DigiTrace</strong> – Intelligent Financial Investigation &amp; Fraud Detection</div>
        <div><i>Every Transaction Leaves a Trace. Every Fraud Leaves a Signal.</i></div>
        <div><Icon name="shield" />Secure Platform | Privacy-Focused | Explainable Intelligence</div>
      </footer>
    </div>
  );
}
