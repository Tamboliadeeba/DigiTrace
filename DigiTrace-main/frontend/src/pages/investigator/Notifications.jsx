import { dateTime } from '../../format.js';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Mail, MailOpen } from 'lucide-react';
import { useNotes } from '../../components/Layout.jsx';
import { Banner, Card, Msg, Select, Stats } from '../../components/ui.jsx';

const TYPES = [['NEW_COMPLAINT', 'New complaint'], ['DATASET_ANALYSIS', 'Analysis'], ['REPORT', 'Report']];
const when = (n) => new Date(n.lastOccurredAt || n.createdAt);

// The record a notification is about is named in its message.
function links(n) {
  const find = (re) => n.message.match(re)?.[0];
  const complaint = n.complaintId || find(/CMP\d+/);
  const record = find(/CASE\d+/);
  return [
    complaint && [`/investigator/dashboard?complaint=${complaint}`, 'Open complaint and evidence'],
    record && [`/investigator/cases/${record}`, n.type === 'REPORT' ? 'Open case and report' : 'Open case'],
    n.type === 'DATASET_ANALYSIS' && ['/investigator/upload', 'Open Upload & Score'],
  ].filter(Boolean);
}

export function Notifications() {
  const { items, unread, markRead } = useNotes();
  const [type, setType] = useState('');
  const [state, setState] = useState('');
  const [day, setDay] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const shown = items.filter((n) => (!type || n.type === type) && (!state || n.read === (state === 'read'))
    && (!day || when(n).toLocaleDateString('en-CA') === day));
  const read = async (ids) => {
    setBusy(true); setError('');
    try { await markRead(ids); } catch (e) { setError(e.message); }
    setBusy(false);
  };

  return (
    <>
      <Banner icon={Bell} title="Your" accent="Notifications" text="Updates on complaints, dataset analysis and reports.">
        <button className="btn" disabled={busy || !unread} onClick={() => read(items.filter((n) => !n.read).map((n) => n.id))}>Mark All as Read</button>
      </Banner>
      <Stats items={[[Bell, items.length, 'Total Notifications'], [Mail, unread, 'Unread', true], [MailOpen, items.length - unread, 'Read']]} />
      <Card title="Updates" icon={Bell} action={<div className="filters">
        <Select aria-label="Notification type" value={type} onChange={setType} options={[['', 'All types'], ...TYPES]} />
        <Select aria-label="Read status" value={state} onChange={setState} options={[['', 'Read and unread'], ['unread', 'Unread'], ['read', 'Read']]} />
        <input type="date" aria-label="Date" value={day} onChange={(e) => setDay(e.target.value)} />
      </div>}>
        <Msg error={error} />
        {shown.map((n) => (
          <div key={n.id} className="filters" style={{ padding: '10px 0', borderBottom: '1px solid #27c5f522' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <strong style={{ color: n.read ? 'var(--lightblue)' : 'var(--white)' }}>{n.title}</strong>
              <div>{n.message}</div>
              <small>{dateTime(when(n))}{n.occurrences > 1 && `, occurred ${n.occurrences} times (last time shown)`}</small>
            </div>
            {links(n).map(([to, text]) => <Link key={to} className="btn small" to={to}>{text}</Link>)}
            {!n.read && <button className="btn small primary" disabled={busy} onClick={() => read([n.id])}>Mark as Read</button>}
          </div>
        ))}
        {!shown.length && <p className="empty">No notifications to show.</p>}
      </Card>
    </>
  );
}
