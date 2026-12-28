import { useEffect, useState } from 'react';
import Icon from '../icons.jsx';
import PortalLayout from '../complaints/PortalLayout.jsx';
import { listComplaints, getStats, getNotifications } from '../complaints/service.js';
import { getSession } from '../auth/authService.js';
import { ROUTES } from '../routes.js';
import './profile.css';

const NA = 'Not available';

export default function UserProfile() {
  const { name, email } = getSession() ?? {};
  const initial = { 'Full Name': name ?? '', 'Email Address': email ?? '', 'Mobile Number': '', 'Date of Birth': '', Gender: '', City: '', State: '', Country: '' };
  const [form, setForm] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [stats, setStats] = useState({});

  useEffect(() => {
    const put = (key, value) => setStats((s) => ({ ...s, [key]: value }));
    getStats().then((d) => put('total', d.totalComplaints), () => {});
    getNotifications().then((d) => put('notes', d.notifications.length), () => {});
    // Count evidence only if every complaint's detail loaded, so the number is never partial.
    listComplaints().then((rows) => {
      if (rows.every((r) => r.evidence)) put('files', rows.reduce((n, r) => n + r.evidence.length, 0));
    }, () => {});
  }, []);

  const edit = () => { setEditing(true); setMessage(''); document.getElementById('personal').scrollIntoView(); };
  const cancel = () => { setForm(initial); setEditing(false); setMessage(''); };
  const soon = (what) => () => setMessage(`${what} is not available yet.`);
  const num = (n) => (n == null ? '—' : String(n).padStart(2, '0'));
  const title = (icon, text) => <h2><Icon name={icon} />{text}</h2>;

  return (
    <PortalLayout active="profile" title="My Profile" crumb="User Profile" query={query} setQuery={setQuery}
      placeholder="Search complaints or documents..."
      onSearch={() => window.location.assign(`${ROUTES.complaints}?q=${encodeURIComponent(query)}`)}>
      {() => <>
        <section className="box hero">
          <Icon name="user" />
          <div><h1>My <b>Profile</b></h1><p>Manage your personal information and account details.</p></div>
          <span className="crest"><Icon name="shield" /></span>
        </section>
        {message && <p className="box notice" role="status">{message}</p>}
        <section className="box">
          {title('user', 'Profile Overview')}
          <div className="summary">
            <span className="avatar"><Icon name="user" /></span>
            <div><h3>{name ?? NA}</h3><p><Icon name="mail" />{email ?? 'Sign in again to show your email'}</p><p><Icon name="user" />User ID: {NA}</p></div>
            <div className="status"><p><Icon name="shield" />Account Status: {NA}</p><p><Icon name="clock" />Member Since: {NA}</p></div>
            <button className="btn solid" onClick={edit}>✎ Edit Profile</button>
          </div>
        </section>
        <div className="pair">
          <section className="box" id="personal">
            <div className="head">{title('report', 'Personal Information')}<button className="btn" onClick={edit}>✎ Edit Information</button></div>
            <div className="fields">
              {Object.entries(form).map(([label, value]) => (
                <label key={label}>{label}<input value={value} readOnly={!editing} placeholder={NA}
                  onChange={(e) => setForm({ ...form, [label]: e.target.value })} /></label>
              ))}
            </div>
          </section>
          <section className="box">
            {title('shield', 'Account Information')}
            <dl className="list">
              {['User ID', 'Account Creation Date', 'Email Verification Status', 'Mobile Verification Status', 'Account Status', 'Last Login']
                .map((k) => <div key={k}><dt>{k}</dt><dd>{NA}</dd></div>)}
            </dl>
          </section>
        </div>
        <div className="pair even">
          <section className="box">
            {title('lock', 'Security & Privacy')}
            <div className="line"><div>Password<small>Keep your password private.</small></div><button className="btn" onClick={soon('Changing your password')}>Change Password</button></div>
            <div className="line"><div>Two-Factor Authentication<small>{NA}</small></div><input type="checkbox" role="switch" aria-label="Two-factor authentication" disabled /></div>
            <div className="line"><div>Login Activity<small>Review your recent account access.</small></div><button className="btn" onClick={soon('Login activity')}>View Activity</button></div>
          </section>
          <section className="box">
            {title('report', 'Account Activity Summary')}
            <div className="counts">
              {[['report', stats.total, 'Total Complaints'], ['upload', stats.files, 'Evidence Files Uploaded'], ['bell', stats.notes, 'Notifications Received']]
                .map(([icon, n, label]) => <div key={label}><Icon name={icon} /><strong>{num(n)}</strong>{label}</div>)}
            </div>
          </section>
        </div>
        <div className="bar">
          <p><Icon name="shield" />Your personal information is protected by DigiTrace security systems.</p>
          <button className="btn" onClick={cancel} disabled={!editing}>Cancel</button>
          <button className="btn solid" disabled={!editing} onClick={() => setMessage('Not saved. Profile editing is not available yet.')}>Save Changes →</button>
        </div>
      </>}
    </PortalLayout>
  );
}
