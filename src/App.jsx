import { useEffect, useState } from 'react';
import { clearSession, getSession } from './services/authService.js';
import { NotificationProvider } from './context/NotificationContext.jsx';
import Layout from './components/Layout.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import InvestigatorApp from './investigator/InvestigatorApp.jsx';
import UserDashboard from './pages/UserDashboard.jsx';
import { ComplaintDetails, ComplaintList, ComplaintSubmission, EvidenceUpload } from './pages/ComplaintPages.jsx';
import { Help, Login, Settings, UserProfile } from './pages/OtherPages.jsx';

// Small hash router, so no extra library is needed.
function useRoute() {
  const read = () => window.location.hash.replace(/^#/, '');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function logout() {
  clearSession();
  window.location.hash = '#/login';
}

export default function App() {
  const route = useRoute();
  const session = getSession();
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const onForbidden = () => setForbidden(true);
    window.addEventListener('digitrace:forbidden', onForbidden);
    return () => window.removeEventListener('digitrace:forbidden', onForbidden);
  }, []);
  useEffect(() => setForbidden(false), [route]);

  if (route === '/login' || !session) return <Login />;

  const investigator = session.role === 'investigator';
  if (investigator && !forbidden) return <InvestigatorApp route={route} session={session} />;

  if (session.role !== 'user' || forbidden || route.startsWith('/investigator')) {
    return (
      <div className="center-screen">
        <div className="card narrow">
          <h2>Access denied</h2>
          <p>This account is not allowed to view this page.</p>
          <button className="btn primary" onClick={logout}>Sign out</button>
        </div>
      </div>
    );
  }

  const [, section, id] = route.split('/');
  let page;
  switch (section) {
    case 'submit': page = <ComplaintSubmission />; break;
    case 'complaints':
      page = id ? <ComplaintDetails key={id} id={decodeURIComponent(id)} /> : <ComplaintList />;
      break;
    case 'evidence': page = <EvidenceUpload key={id} initialId={id ? decodeURIComponent(id) : ''} />; break;
    case 'notifications': page = <NotificationsPage />; break;
    case 'help': page = <Help />; break;
    case 'profile': page = <UserProfile session={session} />; break;
    case 'settings': page = <Settings />; break;
    default: page = <UserDashboard />;
  }

  return (
    <NotificationProvider key={session.token}>
      <Layout route={section} name={session.name}>{page}</Layout>
    </NotificationProvider>
  );
}
