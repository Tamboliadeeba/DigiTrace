import { useState } from 'react';
import Icon from '../icons.jsx';
import { loginUser } from '../auth/authService.js';
import { ROUTES } from '../routes.js';

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(e) {
    e.preventDefault();
    setNotice('');
    if (!email.trim()) return setError('Enter your email address.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (!password) return setError('Enter your password.');
    setError('');
    setLoading(true);
    try {
      await loginUser(email.trim(), password, remember);
      window.location.assign(ROUTES.userDashboard);
    } catch (err) {
      setError(err.status !== undefined ? err.message : 'Could not sign you in. Check your browser storage settings.');
      setLoading(false);
    }
  }

  const register = () => ROUTES.register
    ? window.location.assign(ROUTES.register)
    : setNotice('Account registration is not available yet.');

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="email">Email Address</label>
      <div className="field">
        <Icon name="mail" />
        <input id="email" type="email" autoComplete="email" required value={email}
          placeholder="Enter your registered email" onChange={(e) => setEmail(e.target.value)} />
      </div>
      <label htmlFor="password">Password</label>
      <div className="field">
        <Icon name="lock" />
        <input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" required
          value={password} placeholder="Enter your password" onChange={(e) => setPassword(e.target.value)} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
          <Icon name={show ? 'eye' : 'eyeOff'} />
        </button>
      </div>
      <div className="row">
        <label><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Remember Me</label>
        <button type="button" className="link"
          onClick={() => { setError(''); setNotice('Password recovery is not available yet.'); }}>Forgot Password?</button>
      </div>
      {error && <p className="message error" role="alert">{error}</p>}
      {notice && <p className="message" role="status">{notice}</p>}
      <button className="cta" disabled={loading}>{loading ? 'Signing in…' : 'LOGIN SECURELY →'}</button>
      <div className="divider">New to DigiTrace?</div>
      <button type="button" className="outline" onClick={register}>Create an Account</button>
    </form>
  );
}
