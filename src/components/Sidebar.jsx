import { NavLink, useNavigate } from 'react-router-dom';
import { Logo } from './Artwork.jsx';
import { Home, Doc, Report, Cloud, Bell, Help, User, Gear, Logout } from './Icons.jsx';
import { clearSession, LOGIN_PATH } from '../auth/auth.js';

// Apne existing routes ke hisaab se paths badlo.
const MAIN = [
  ['/user/dashboard', 'Dashboard', Home],
  ['/user/submit-complaint', 'Submit Complaint', Report],
  ['/user/complaints', 'My Complaints', Doc],
  ['/user/evidence', 'Upload Evidence', Cloud],
  ['/user/notifications', 'Notifications', Bell],
  ['/user/help', 'Help & Support', Help],
];
const MORE = [['/user/profile', 'User Profile', User], ['/user/settings', 'Settings', Gear]];

export default function Sidebar({ unread }) {
  const navigate = useNavigate();
  const item = ([to, label, Icon]) => (
    <NavLink key={to} to={to} className="nav-item" title={label}>
      <Icon /> <span>{label}</span>
      {label === 'Notifications' && unread > 0 && <b className="badge">{unread}</b>}
    </NavLink>
  );
  return (
    <aside className="sidebar">
      <div className="side-logo">
        <Logo />
        <strong>Digi<b>Trace</b></strong>
        <small>INVESTIGATION PORTAL</small>
      </div>
      <nav>
        {MAIN.map(item)}
        <hr />
        {MORE.map(item)}
        <button type="button" className="nav-item" title="Logout"
          onClick={() => { clearSession(); navigate(LOGIN_PATH.user); }}>
          <Logout /> <span>Logout</span>
        </button>
      </nav>
    </aside>
  );
}
