/* Use ONLY if your project has no sidebar component yet. */
import React from 'react';
import Icon from '../Icon';
import mark from '../../assets/digitrace-mark.png';

const MAIN = [
  ['dashboard', 'home', 'Dashboard'], ['cases', 'folder', 'Investigation Cases'],
  ['transactions', 'bars', 'Transaction Analysis'], ['mule', 'users', 'Mule Account Detection'],
  ['network', 'network', 'Network Visualization'], ['risk', 'shieldAlert', 'Risk Assessment'],
  ['reports', 'file', 'Investigation Reports'], ['alerts', 'bell', 'Alerts & Notifications'],
];
const BOTTOM = [['profile', 'user', 'Investigator Profile'], ['settings', 'gear', 'Settings']];

export default function DigiTraceSidebar({ routes, unread, onNavigate, onLogout, active = 'mule' }) {
  const item = ([key, icon, label]) => (
    <a key={key} href={routes[key]} className={key === active ? 'active' : ''} aria-current={key === active ? 'page' : undefined}
      onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); onNavigate(routes[key]); }}>
      <Icon name={icon} size={28} /><span>{label}</span>
      {key === 'alerts' && unread > 0 && <b className="mdd-badge">{unread}</b>}
    </a>
  );
  return (
    <nav className="mdd-sidebar" aria-label="Main">
      <div className="mdd-brand">
        <img src={mark} alt="" />
        <strong>Digi<em>Trace</em></strong>
        <i />
        <small>INVESTIGATION PORTAL</small>
      </div>
      {MAIN.map(item)}
      <hr />
      {BOTTOM.map(item)}
      <button onClick={onLogout}><Icon name="logout" size={28} /><span>Logout</span></button>
    </nav>
  );
}
