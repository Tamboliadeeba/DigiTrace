import { useState } from 'react';
import { useNotifications } from '../context/NotificationContext.jsx';
import { Filters, HeroBanner, NotificationItem, Statistics } from '../components/NotificationParts.jsx';
import { ErrorBox, Icon, Skeleton } from '../components/ui.jsx';
import '../notifications.css';

export default function NotificationsPage() {
  const { items, unread, loading, error, actionError, markingAll, markRead, markAllRead, refresh } =
    useNotifications();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [summary, setSummary] = useState(null);

  const q = query.trim().toLowerCase();
  const visible = items.filter(
    (n) => (filter === 'all' || n.read === (filter === 'read')) && n.message.toLowerCase().includes(q)
  );

  async function onMarkAll() {
    setSummary(null);
    setSummary(await markAllRead());
  }

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <a href="#/dashboard"><Icon name="home" size={22} /> Home</a>
        <Icon name="chevron" size={14} />
        <span aria-current="page">Notifications</span>
      </nav>

      <HeroBanner unread={unread} busy={markingAll} onMarkAll={onMarkAll} />

      {summary && (summary.failed ? (
        <ErrorBox message={`${summary.failed} of ${summary.total} could not be marked as read: ${summary.reason}`} />
      ) : (
        <div className="message success" role="status">
          {summary.total} {summary.total === 1 ? 'notification' : 'notifications'} marked as read.
        </div>
      ))}
      {actionError && !summary && <ErrorBox message={actionError} />}
      {error && <ErrorBox message={error} onRetry={refresh} />}

      <Statistics total={items.length} unread={unread} loading={loading || (!!error && !items.length)} />
      <Filters filter={filter} onFilter={setFilter} query={query} onQuery={setQuery} />

      <section className="n-activity">
        <header><Icon name="bolt" size={34} /><h2>Recent Activity</h2></header>
        {loading ? <Skeleton rows={5} /> : visible.length ? (
          <ul>{visible.map((n) => <NotificationItem key={n.id} item={n} onRead={markRead} />)}</ul>
        ) : (
          <p className="empty">
            {!items.length
              ? (error ? 'Notifications could not be loaded.' : "You're all caught up. No new notifications.")
              : q ? 'No notifications match your search.' : `No ${filter} notifications.`}
          </p>
        )}
      </section>
    </>
  );
}
