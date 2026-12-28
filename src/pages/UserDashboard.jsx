import { useNotifications } from '../context/NotificationContext.jsx';
import { complaintService, dashboardService } from '../services/dataServices.js';
import HeroArt from '../components/HeroArt.jsx';
import { Card, ComplaintRows, ErrorBox, Icon, NotificationRows, Skeleton, useApi } from '../components/ui.jsx';

function WelcomeBanner() {
  return (
    <section className="hero">
      <HeroArt />
      <div className="hero-text">
        <h2>Your Financial<br /><span>Security Matters.</span></h2>
        <div className="underline" />
        <p>Manage your complaints, submit evidence and stay updated on your reported suspicious transactions.</p>
        <a className="btn gold" href="#/submit"><Icon name="plus" /> Submit a Complaint</a>
      </div>
    </section>
  );
}

function StatisticsCard({ refreshKey }) {
  const { data, error, loading, reload } = useApi((s) => dashboardService.get(s), [refreshKey]);
  const stats = [
    ['file', 'Total Complaints', data?.totalComplaints],
    ['check', 'Resolved', data?.resolved],
    ['clock', 'Open', data?.open]
  ];
  return (
    <Card icon="chart" title="Your Statistics" link="View Details" to="#/complaints">
      {loading && !data ? <Skeleton /> : error ? <ErrorBox message={error} onRetry={reload} /> : (
        <div className="stats">
          {stats.map(([icon, label, value]) => (
            <div key={label}>
              <Icon name={icon} size={36} />
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function AccountStatusCard() {
  return (
    <Card icon="shield" title="Account Status" className="account-card">
      <div className="status-panel">
        <div className="ring"><Icon name="shield" size={50} /></div>
        <div>
          <h3>Your Session is Secure</h3>
          <p>You are securely connected to DigiTrace.</p>
        </div>
      </div>
    </Card>
  );
}

function RecentComplaints({ refreshKey }) {
  const { data, error, loading, reload } = useApi((s) => complaintService.list(s), [refreshKey]);
  // The contract gives no date or sort order, so the server's order is kept.
  const recent = data?.complaints.slice(0, 3);
  return (
    <Card icon="file" title="Recent Complaints" link="View All" to="#/complaints">
      {loading && !data ? <Skeleton /> : error ? <ErrorBox message={error} onRetry={reload} /> :
        recent.length ? <ComplaintRows complaints={recent} /> : (
          <div className="empty">
            <p>No complaints submitted yet.</p>
            <a className="btn primary" href="#/submit">Submit Your First Complaint</a>
          </div>
        )}
    </Card>
  );
}

function NotificationPanel() {
  const { items, loading, error, actionError, markRead } = useNotifications();
  return (
    <Card icon="bell" title="Notifications" link="View All" to="#/notifications">
      {(error || actionError) && <ErrorBox message={error || actionError} />}
      {loading ? <Skeleton /> : items.length ? <NotificationRows items={items.slice(0, 3)} onRead={markRead} /> :
        !error && <p className="empty">You're all caught up. No new notifications.</p>}
    </Card>
  );
}

export default function UserDashboard() {
  // Statistics and complaints refresh when a new notification arrives.
  const { items } = useNotifications();
  const refreshKey = items.map((n) => n.id).join(',');
  return (
    <>
      <WelcomeBanner />
      <div className="grid">
        <StatisticsCard refreshKey={refreshKey} />
        <AccountStatusCard />
        <RecentComplaints refreshKey={refreshKey} />
        <NotificationPanel />
      </div>
    </>
  );
}
