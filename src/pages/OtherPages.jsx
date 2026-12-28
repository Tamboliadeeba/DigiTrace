import { useState } from 'react';
import { useNotifications } from '../context/NotificationContext.jsx';
import { authApi } from '../services/dataServices.js';
import { saveSession } from '../services/authService.js';
import { Card, ErrorBox, NotificationRows, Skeleton } from '../components/ui.jsx';

// Replace with your existing User Login page if you already have one.
export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const session = await authApi.login(email, password);
      if (session.role !== 'user') return setError('Please use a user account to sign in here.');
      saveSession(session);
      window.location.hash = '#/dashboard';
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center-screen">
      <div className="card narrow">
        <h2>Digi<span className="cyan">Trace</span> User Login</h2>
        {error && <ErrorBox message={error} />}
        <form onSubmit={submit}>
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </div>
    </div>
  );
}

export function Notifications() {
  const { items, loading, error, markRead } = useNotifications();
  return (
    <Card icon="bell" title="Notifications" className="page">
      {error && <ErrorBox message={error} />}
      {loading ? <Skeleton /> : items.length ? <NotificationRows items={items} onRead={markRead} /> :
        !error && <p className="empty">You're all caught up. No new notifications.</p>}
    </Card>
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
