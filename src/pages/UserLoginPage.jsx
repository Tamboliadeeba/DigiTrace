import Icon from '../icons.jsx';
import Logo from '../Logo.jsx';
import { Network, Bank, Fingerprint, Chart } from '../Art.jsx';
import LoginForm from './LoginForm.jsx';
import { ROUTES } from '../routes.js';
import './login.css';

const FEATURES = [['shieldLock', 'Secure Complaint Submission'], ['docSearch', 'Evidence Management'], ['clock', 'Complaint Tracking']];

export default function UserLoginPage() {
  return (
    <main className="login">
      <Network className="deco net" /><Fingerprint className="deco print" />
      <Chart className="deco bars" /><Bank className="deco building" />
      <svg className="deco paths" viewBox="0 0 900 180" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="#27C5F5">
        <path d="M0 140C250 40 420 60 520 100S700 170 900 90" strokeWidth="4" />
        <path d="M0 165C260 70 430 85 540 125S720 185 900 120" strokeWidth="1.5" />
      </svg>
      <section className="promo">
        <a className="logo" href={ROUTES.home}><Logo /></a>
        <p className="tagline">Every Transaction Leaves a Trace.<br />Every Fraud Leaves a Signal.</p>
        <h1>Your Security.<br /><b>Your Control.</b></h1>
        <p className="intro">Report suspicious financial transactions, submit supporting evidence and stay informed about your complaint status through one secure platform.</p>
        <ul>{FEATURES.map(([icon, text]) => <li key={icon}><Icon name={icon} />{text}</li>)}</ul>
      </section>
      <section className="panel">
        <div className="emblem-sm"><Icon name="user" /><Icon name="shield" /></div>
        <h2>User Login</h2>
        <p className="sub">Login to your DigiTrace User Portal.</p>
        <LoginForm />
        <p className="assure"><Icon name="shield" />Your information is protected with secure authentication.</p>
      </section>
    </main>
  );
}
