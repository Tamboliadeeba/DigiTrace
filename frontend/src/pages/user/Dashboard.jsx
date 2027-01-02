import { Link } from 'react-router-dom';
import { Bell, CheckCircle2, ChevronRight, Clock, FileText, Fingerprint, Plus, XCircle } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { useNotes } from '../../components/Layout.jsx';
import { Badge, Card, Msg, Stats } from '../../components/ui.jsx';
import { ago, date } from '../../format.js';

export function Dashboard() {
  const { data, error } = useLoad(api.dashboard);
  const list = useLoad(api.complaints);
  const { items } = useNotes();
  return (
    <>
      <section className="welcome">
        <div>
          <h2>Your Financial<br /><b>Security Matters.</b></h2>
          <p>Manage your complaints, submit evidence and stay updated on your reported suspicious transactions.</p>
          <Link className="btn gold" to="/user/submit"><Plus size={16} />Submit a Complaint</Link>
        </div>
        <Fingerprint size={150} strokeWidth={1} />
      </section>
      <Msg error={error || list.error} />
      <div className="grid two-one">
        <Card className="wide" title="Your Statistics" icon={FileText} action={<Link to="/user/complaints">View Details →</Link>}>
          <Stats items={[[FileText, data?.totalComplaints, 'Total Complaints'], [Clock, data?.submitted, 'Submitted'], [Clock, data?.underReview, 'Under Review'], [CheckCircle2, data?.resolved, 'Resolved'], [XCircle, data?.rejected, 'Rejected']]} />
        </Card>
        <Card title="Recent Complaints" icon={FileText} action={<Link to="/user/complaints">View All →</Link>}>
          <ul className="list">
            {(list.data?.complaints || []).slice(0, 3).map((c) => (
              <li key={c.complaintId}>
                <Link to={`/user/complaints?open=${c.complaintId}`}>
                  <div><b>{c.complaintId}</b><small>{c.title}{c.incidentDate && ` · ${date(c.incidentDate)}`}</small></div>
                  <Badge value={c.status} /><ChevronRight size={16} />
                </Link>
              </li>
            ))}
            {list.loading && !list.data && <li className="empty">Loading…</li>}
            {list.error && <li className="empty">Could not load complaints. <button className="btn small" onClick={list.reload}>Try again</button></li>}
            {list.data?.complaints.length === 0 && <li className="empty">No complaints yet.</li>}
          </ul>
        </Card>
        <Card title="Notifications" icon={Bell} action={<Link to="/user/notifications">View All →</Link>}>
          <ul className="list">
            {items.slice(0, 3).map((n) => <li key={n.id} className="row"><i className="dot" /><span>{n.message}</span><small>{ago(n.createdAt)}</small></li>)}
            {!items.length && <li className="empty">No notifications.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
