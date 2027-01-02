import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Cpu, Eye, EyeOff, FileSearch, FileText, Lock, LockKeyhole, Mail, Share2, ShieldCheck, User, UserCheck } from 'lucide-react';
import { api } from '../api/index.js';
import { USE_MOCK } from '../api/client.js';
import { getSession, saveSession } from '../session.js';
import { Background, WorldMap } from '../components/Artwork.jsx';
import { Fingerprint } from '../components/Art.jsx';
import { Msg } from '../components/ui.jsx';
import logo from '../assets/logo.png';

function Input({ icon: Icon, type = 'text', label, ...props }) {
  const [show, setShow] = useState(false);
  const password = type === 'password';
  return (
    <label className="auth-field">
      <span>{label}</span>
      <div>
        <Icon size={18} />
        <input {...props} type={password && show ? 'text' : type} />
        {password && <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <Eye size={18} /> : <EyeOff size={18} />}</button>}
      </div>
    </label>
  );
}

function Shell({ headline, text, features, tone = '', children }) {
  return (
    <main className={`auth ${tone}`}>
      <Background /><Fingerprint className="auth-print" />
      <section className="auth-promo">
        <Link to="/" className="logo big"><img src={logo} alt="" /><span>Digi<b>Trace</b></span></Link>
        <p className="tagline">Every Transaction Leaves a Trace. Every Fraud Leaves a Signal.</p>
        <h1>{headline[0]}<br /><em>{headline[1]}</em></h1>
        <p className="intro">{text}</p>
        <ul>{features.map(([I, t]) => <li key={t}><I size={34} />{t}</li>)}</ul>
        <WorldMap />
      </section>
      <section className="auth-card">{children}</section>
    </main>
  );
}

const USER_PROMO = {
  headline: ['Your Security.', 'Your Control.'],
  text: 'Report suspicious financial transactions, submit supporting evidence and stay informed about your complaint status through one secure platform.',
  features: [[LockKeyhole, 'Secure Complaint Submission'], [FileSearch, 'Evidence Management'], [Clock, 'Complaint Tracking']],
};

function Login({ role }) {
  const investigator = role === 'investigator';
  const navigate = useNavigate();
  const note = useLocation().state?.note;
  const key = `digitrace.remember.${role}`;
  const [id, setId] = useState(() => localStorage.getItem(key) || '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(() => !!localStorage.getItem(key));
  const [error, setError] = useState('');
  const [info, setInfo] = useState(note || '');
  const [busy, setBusy] = useState(false);
  if (getSession()?.role === role) return <Navigate to={`/${role}/dashboard`} replace />;

  async function submit(e) {
    e.preventDefault();
    setError(''); setInfo('');
    if (!id.trim() || !password) return setError(`Enter your ${investigator ? 'Investigator ID' : 'email'} and password.`);
    setBusy(true);
    try {
      const data = await api.login(investigator ? { investigatorId: id.trim(), password } : { email: id.trim(), password });
      if (data.role !== role) throw new Error('This account cannot sign in here.');
      saveSession({ ...data, ...(investigator ? { investigatorId: id.trim() } : { email: id.trim() }) }, remember);
      if (remember) localStorage.setItem(key, id.trim()); else localStorage.removeItem(key);
      navigate(`/${role}/dashboard`, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Shell {...(investigator ? {
      tone: 'investigator',
      headline: ['Follow the Money.', 'Uncover the Network.'],
      text: 'Advanced intelligence for detecting suspicious financial networks and tracing fraudulent money flows.',
      features: [[Cpu, 'AI-Powered Risk Intelligence'], [Share2, 'Connected Account Analysis'], [FileText, 'Explainable Investigation Reports']],
    } : USER_PROMO)}>
      <form onSubmit={submit} noValidate>
        <span className="auth-emblem">{investigator ? <LockKeyhole size={44} /> : <UserCheck size={44} />}</span>
        <h2>{investigator ? 'Investigator' : 'User'} Login</h2>
        <p>{investigator ? 'Secure access to the DigiTrace Investigation Portal.' : 'Login to your DigiTrace User Portal.'}</p>
        <Input icon={investigator ? User : Mail} label={investigator ? 'Investigator ID' : 'Email Address'} autoComplete="username"
          placeholder={investigator ? 'Enter your Investigator ID' : 'Enter your registered email'} value={id} onChange={(e) => setId(e.target.value)} />
        <Input icon={Lock} label="Password" type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="auth-row">
          <label><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Remember Me</label>
          <button type="button" className="link" onClick={() => setInfo('Password recovery is not available yet. Please contact support.')}>Forgot Password?</button>
        </div>
        <Msg error={error} /><Msg ok={info} />
        <button className="btn primary big" disabled={busy}>{busy ? 'Signing in…' : investigator ? 'SECURE LOGIN' : 'LOGIN SECURELY'}<ArrowRight size={18} /></button>
        {!investigator && <><div className="or">New to DigiTrace?</div><Link className="btn big" to="/register">Create an Account</Link></>}
        <p className="assure"><ShieldCheck size={16} />{investigator ? 'Protected Investigator Access · Authorized Personnel Only' : 'Your information is protected with secure authentication.'}</p>
        {USE_MOCK && <p className="demo">Demo: {investigator ? 'INV001' : 'asha@example.com'} / password123</p>}
      </form>
    </Shell>
  );
}
export const UserLogin = () => <Login key="user" role="user" />;
export const InvestigatorLogin = () => <Login key="inv" role="investigator" />;

export function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bind = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  async function submit(e) {
    e.preventDefault();
    if (!form.name.trim() || !/^\S+@\S+\.\S+$/.test(form.email)) return setError('Enter your name and a valid email.');
    if (form.password.length < 8) return setError('Password needs 8 or more characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      await api.register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      navigate('/user/login', { state: { note: 'Account created. You can log in now.' } });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <Shell {...USER_PROMO}>
      <form onSubmit={submit} noValidate>
        <span className="auth-emblem"><UserCheck size={44} /></span>
        <h2>Create an Account</h2><p>Register for the DigiTrace User Portal.</p>
        <Input icon={User} label="Full Name" autoComplete="name" {...bind('name')} />
        <Input icon={Mail} label="Email Address" type="email" autoComplete="email" {...bind('email')} />
        <Input icon={Lock} label="Password" type="password" autoComplete="new-password" {...bind('password')} />
        <Input icon={Lock} label="Confirm Password" type="password" autoComplete="new-password" {...bind('confirm')} />
        <Msg error={error} />
        <button className="btn primary big" disabled={busy}>Create Account<ArrowRight size={18} /></button>
        <p className="assure">Already registered? <Link className="link" to="/user/login">Log in</Link></p>
      </form>
    </Shell>
  );
}
