import { useState } from 'react';
import { authApi } from '../services/dataServices.js';
import { saveSession } from '../services/authService.js';
import { Card, ErrorBox } from '../components/ui.jsx';

// Replace with your existing User Login page if you already have one.
export function Login() {
  const [type, setType] = useState('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const investigator = type === 'investigator';
      const session = investigator
        ? await authApi.investigatorLogin(email.trim(), password)
        : await authApi.login(email, password);
      if (session.role !== type) return setError(`Please use an ${investigator ? 'investigator' : 'user'} account here.`.replace('an user', 'a user'));
      saveSession({ ...session, investigatorId: investigator ? email.trim() : undefined });
      window.location.hash = investigator ? '#/investigator/dashboard' : '#/dashboard';
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center-screen">
      <div className="card narrow">
        <h2>Digi<span className="cyan">Trace</span> {type === 'user' ? 'User' : 'Investigator'} Login</h2>
        {error && <ErrorBox message={error} />}
        <form onSubmit={submit}>
          <label>{type === 'user' ? 'Email' : 'Investigator ID'}
            <input type={type === 'user' ? 'email' : 'text'} value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <button type="button" className="btn secondary"
            onClick={() => { setType(type === 'user' ? 'investigator' : 'user'); setEmail(''); setError(''); }}>
            {type === 'user' ? 'Investigator login' : 'User login'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function Help() {
  return (
    <Card icon="support" title="Help & Support" className="page">
      <h3>How to report a suspicious transaction</h3>
      <p>Open Submit Complaint and enter the amount, transaction ID and incident date.</p>
      <h3>Adding evidence</h3>
      <p>Open Upload Evidence, choose your complaint and add a PNG, JPG or PDF up to 5 MB.</p>
      <h3>Tracking progress</h3>
      <p>My Complaints shows the current status. Updates also appear in Notifications.</p>
    </Card>
  );
}

export function UserProfile({ session }) {
  return (
    <Card icon="user" title="User Profile" className="page">
      <dl>
        <dt>Name</dt><dd>{session.name}</dd>
        <dt>Role</dt><dd>User</dd>
      </dl>
      <p>Profile editing is not available yet.</p>
    </Card>
  );
}

export function Settings() {
  return (
    <Card icon="settings" title="Settings" className="page">
      <p>Account settings are not available yet.</p>
    </Card>
  );
}
