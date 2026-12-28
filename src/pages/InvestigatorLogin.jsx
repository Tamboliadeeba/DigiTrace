import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import InputField from '../components/InputField.jsx';
import { Logo, WorldMap, Background } from '../components/Artwork.jsx';
import { User, Lock, Eye, EyeOff, Shield, Chip, Network, Report } from '../components/Icons.jsx';
import { login } from '../services/api.js';
import { saveSession, getToken } from '../auth/auth.js';
import './InvestigatorLogin.css';

const REMEMBER_KEY = 'dt_investigator_id'; // only the ID is remembered, never password or token
const readId = () => { try { return localStorage.getItem(REMEMBER_KEY) || ''; } catch { return ''; } };

const FEATURES = [
  [Chip, 'AI-Powered Risk Intelligence'],
  [Network, 'Connected Account Analysis'],
  [Report, 'Explainable Investigation Reports'],
];

export default function InvestigatorLogin() {
  const navigate = useNavigate();
  const [id, setId] = useState(readId);
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(() => readId() !== '');
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  if (getToken('investigator')) return <Navigate to="/investigator/dashboard" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!id.trim()) return setMessage('Please enter your Investigator ID.');
    if (!password) return setMessage('Please enter your password.');
    setMessage('');
    setLoading(true);
    try {
      const data = await login(id.trim(), password);
      if (!data?.token) throw new Error('no token');
      if (data.role !== 'investigator') {
        setMessage('Access denied. Investigator credentials required.');
        return;
      }
      try {
        if (remember) localStorage.setItem(REMEMBER_KEY, id.trim());
        else localStorage.removeItem(REMEMBER_KEY);
      } catch { /* storage blocked: skip */ }
      saveSession(data.token, data.name);
      navigate('/investigator/dashboard', { replace: true });
    } catch (err) {
      const messages = {
        0: 'Unable to connect to the server. Please try again.',
        400: 'Please enter both your Investigator ID and password.',
        401: 'Invalid Investigator ID or password.',
        403: 'Access denied. Investigator credentials required.',
      };
      setMessage(messages[err.status] || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <Background />

      <section className="intro">
        <div className="brand"><Logo /><span>Digi<b>Trace</b></span></div>
        <div className="gold-line" />
        <p className="tagline">Every Transaction Leaves a Trace. Every Fraud Leaves a Signal.</p>
        <h1>Follow the Money.<br /><em>Uncover the Network.</em></h1>
        <p className="description">Advanced intelligence for detecting suspicious financial networks and tracing fraudulent money flows.</p>
        <ul className="features">
          {FEATURES.map(([Icon, text]) => <li key={text}><Icon size={46} /><span>{text}</span></li>)}
        </ul>
        <WorldMap />
      </section>

      <section className="panel">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <div className="emblem">
            <svg width="86" height="92" viewBox="0 0 86 92" aria-label="Security shield">
              <path d="M43 4l36 13v26c0 22-15 37-36 45C22 80 7 65 7 43V17z" fill="none" stroke="var(--cyan)" strokeWidth="3.500" />
              <rect x="30" y="42" width="26" height="21" rx="4" fill="var(--white)" />
              <path d="M35 42v-6a8 8 0 0116 0v6" fill="none" stroke="var(--white)" strokeWidth="4" />
              <circle cx="43" cy="52" r="3.500" fill="var(--midnight)" />
            </svg>
          </div>
          <h2>Investigator Login</h2>
          <p className="subtitle">Secure access to the DigiTrace Investigation Portal.</p>

          <InputField id="investigatorId" label="INVESTIGATOR ID" icon={<User />}
            placeholder="Enter your Investigator ID" autoComplete="username"
            value={id} onChange={(e) => setId(e.target.value)} />

          <InputField id="password" label="PASSWORD" icon={<Lock />}
            type={show ? 'text' : 'password'} placeholder="Enter your password" autoComplete="current-password"
            value={password} onChange={(e) => setPassword(e.target.value)}
            right={
              <button type="button" className="eye" onClick={() => setShow(!show)}
                aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <Eye /> : <EyeOff />}
              </button>
            } />

          <div className="options">
            <label><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember Me</label>
            <button type="button" className="link" onClick={() => setMessage('Password recovery is not available yet.')}>
              Forgot Password?
            </button>
          </div>

          {message && <p className="message" role="alert">{message}</p>}

          <button type="submit" className="submit" disabled={loading}>
            {loading ? 'SIGNING IN…' : <>SECURE LOGIN <span>→</span></>}
          </button>

          <div className="protected"><Shield /> Protected Investigator Access</div>
          <p className="authorized">Authorized Personnel Only</p>
        </form>
      </section>
    </main>
  );
}
