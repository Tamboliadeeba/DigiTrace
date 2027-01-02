import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, CheckCircle2, ChevronRight, FileText, Mail } from 'lucide-react';
import { useNotes } from '../components/Layout.jsx';
import { Badge, Banner, Card, Select, Stats } from '../components/ui.jsx';
import { Donut } from '../components/charts.jsx';
import { ago, dateTime } from '../format.js';

function useFiltered() {
  const notes = useNotes();
  const [tab, setTab] = useState('All');
  const [q, setQ] = useState('');
  const [since, setSince] = useState('');
  const [type, setType] = useState('');
  const rows = notes.items.filter((n) => (tab === 'All' || (tab === 'Unread' && !n.read) || (tab === 'Read' && n.read) || (tab === 'Critical' && n.severity === 'HIGH'))
    && (!q || `${n.title || ''} ${n.message} ${n.complaintId || ''}`.toLowerCase().includes(q.toLowerCase()))
    && (!type || n.title === type) && (!since || (n.createdAt || '') >= since));
  const types = [...new Set(notes.items.map((n) => n.title).filter(Boolean))];
  return { ...notes, rows, tab, setTab, q, setQ, since, setSince, type, setType, types };
}

function Filters({ f, tabs }) {
  return (
    <div className="filters">
      {tabs.map((t) => <button key={t} className={`btn ${f.tab === t ? 'primary' : ''}`} onClick={() => f.setTab(t)}>{t}</button>)}
      <Select aria-label="Type" value={f.type} onChange={f.setType} options={[['', 'All types'], ...f.types]} />
      <label>Since <input type="date" value={f.since} onChange={(e) => f.setSince(e.target.value)} /></label>
      <input aria-label="Search notifications" placeholder="Search…" value={f.q} onChange={(e) => f.setQ(e.target.value)} />
    </div>
  );
}

function Feed({ f, to, param = 'q' }) {
  return (
    <ul className="feed">
      {f.rows.map((n) => (
        <li key={n.id} className={n.read ? '' : 'unread'}>
          {n.severity === 'HIGH' ? <AlertTriangle className="gold-text" /> : <FileText />}
          <div><b>{n.title || 'Notification'}</b><span>{n.message}</span></div>
          <small>{n.complaintId}</small>
          <small title={dateTime(n.createdAt)}>{ago(n.createdAt)}</small>
          {n.severity && <Badge value={n.severity} />}
          <button className="btn small" disabled={n.read} onClick={() => f.markRead([n.id])}>{n.read ? 'Read' : 'Mark read'}</button>
          {n.complaintId ? <Link aria-label={`Open ${n.complaintId}`} to={`${to}?${param}=${n.complaintId}`}><ChevronRight size={18} /></Link> : <span />}
        </li>
      ))}
      {!f.rows.length && <li className="empty">No notifications match.</li>}
    </ul>
  );
}
const allUnread = (f) => <button className="btn primary" disabled={!f.unread} onClick={() => f.markRead(f.items.filter((n) => !n.read).map((n) => n.id))}>Mark All as Read</button>;

export function UserNotifications() {
  const f = useFiltered();
  return (
    <>
      <Banner icon={Bell} title="Notifications" text="Stay updated on your complaints, evidence and investigation progress.">{allUnread(f)}</Banner>
      <Stats items={[[Bell, f.items.length, 'Total Notifications'], [Mail, f.unread, 'Unread'], [CheckCircle2, f.items.length - f.unread, 'Read']]} />
      <Filters f={f} tabs={['All', 'Unread', 'Read']} />
      <Card title="Recent Activity"><Feed f={f} to="/user/complaints" param="open" /></Card>
    </>
  );
}

export function Alerts() {
  const f = useFiltered();
  const of = (s) => f.items.filter((n) => n.severity === s).length;
  return (
    <>
      <Banner icon={Bell} title="Alerts &" accent="Notifications" text="Monitor fraud detection alerts, suspicious activity and investigation updates.">{allUnread(f)}</Banner>
      <Stats items={[[FileText, f.items.length, 'Total Alerts'], [Mail, f.unread, 'Unread Alerts'], [AlertTriangle, of('HIGH'), 'Critical Alerts', true]]} />
      <Filters f={f} tabs={['All', 'Unread', 'Critical']} />
      <div className="grid three-one">
        <Card title="Recent Alerts" icon={Bell}><Feed f={f} to="/investigator/complaints" /></Card>
        <Card title="Alert Summary"><Donut data={[{ name: 'High priority', value: of('HIGH') }, { name: 'Medium priority', value: of('MEDIUM') }, { name: 'Informational', value: f.items.length - of('HIGH') - of('MEDIUM') }]} /></Card>
      </div>
    </>
  );
}
