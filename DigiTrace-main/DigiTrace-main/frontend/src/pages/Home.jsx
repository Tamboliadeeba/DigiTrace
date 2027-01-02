import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CloudUpload, Clock, Cpu, FilePlus2, FileText, Menu, Search, Share2, ShieldCheck, User } from 'lucide-react';
import { Network, Bank, Fingerprint, Chart, Laptop } from '../components/Art.jsx';
import logo from '../assets/logo.png';

const PORTALS = [
  ['investigator', 'Investigator', Search, [[Cpu, 'AI-Powered Risk Analysis'], [Share2, 'Account Network Visualization'], [FileText, 'Investigation Reports']]],
  ['user', 'User', User, [[FilePlus2, 'Submit Fraud Complaints'], [CloudUpload, 'Upload Supporting Evidence'], [Clock, 'Track Complaint Status']]],
];

export default function Home() {
  const [active, setActive] = useState('home');
  const [open, setOpen] = useState(false);
  return (
    <div className="home" id="home">
      <header className="home-nav">
        <a className="logo" href="#home"><img src={logo} alt="" /><span>Digi<b>Trace</b></span></a>
        <button className="icon-btn home-menu" aria-label="Menu" onClick={() => setOpen(!open)}><Menu /></button>
        <nav className={open ? 'open' : ''}>
          {[['Home', 'home'], ['About', 'about'], ['How It Works', 'how'], ['Contact', 'contact']].map(([text, id]) => (
            <a key={id} href={`#${id}`} className={active === id ? 'active' : ''} onClick={() => { setActive(id); setOpen(false); }}>{text}</a>
          ))}
        </nav>
        <span className="secure"><ShieldCheck size={24} />Secure Financial Intelligence Platform</span>
      </header>
      <main>
        <Network className="art a1" /><Bank className="art a2" /><Network className="art a3" /><Fingerprint className="art a4" /><Chart className="art a5" />
        <section id="about" className="hero">
          <h1>Every Transaction Leaves a <em>Trace.</em><br />Every Fraud Leaves a <em className="gold">Signal.</em></h1>
          <p>Empowering individuals and financial investigators with intelligent tools to identify suspicious transactions, uncover connected mule accounts and trace fraudulent money flows.</p>
        </section>
        <section id="how" className="portals">
          {PORTALS.map(([key, name, Icon, features]) => (
            <article key={key} className="portal">
              {key === 'investigator' ? <Bank className="portal-art" /> : <Laptop className="portal-art" />}
              <span className="emblem"><Icon size={44} /></span>
              <h2>{name} <b>Portal</b></h2>
              <ul>{features.map(([I, text]) => <li key={text}><I size={24} />{text}</li>)}</ul>
              <Link className="btn primary big" to={`/${key}/login`}>Continue as {name}<ArrowRight size={18} /></Link>
            </article>
          ))}
        </section>
      </main>
      <footer id="contact">
        <span><strong>DigiTrace</strong> – Intelligent Financial Investigation &amp; Fraud Detection</span>
        <i>Every Transaction Leaves a Trace. Every Fraud Leaves a Signal.</i>
        <span><ShieldCheck size={16} />Secure Platform | Privacy-Focused | Explainable Intelligence</span>
      </footer>
    </div>
  );
}
