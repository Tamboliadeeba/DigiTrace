// The ONE router. Every page of the website is listed here.
import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AnimatedBackground from './components/AnimatedBackground.jsx';
import Layout from './components/Layout.jsx';
import { getSession } from './session.js';
import Home from './pages/Home.jsx';
import { UserLogin, InvestigatorLogin, Register } from './pages/Auth.jsx';

const page = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const complaints = () => import('./pages/user/Complaints.jsx');
const account = () => import('./pages/user/Account.jsx');
const notes = () => import('./pages/Notifications.jsx');
const manage = () => import('./pages/investigator/Manage.jsx');

const sections = () => import('./pages/investigator/Sections.jsx');
const cases = () => import('./pages/investigator/Cases.jsx');
const signals = () => import('./pages/investigator/Signals.jsx');

const USER = [
  ['dashboard', page(() => import('./pages/user/Dashboard.jsx'), 'Dashboard')],
  ['submit', page(complaints, 'SubmitComplaint')],
  ['complaints', page(complaints, 'MyComplaints')],
  ['evidence', page(complaints, 'UploadEvidence')],
  ['notifications', page(notes, 'UserNotifications')],
  ['help', page(account, 'Help')],
  ['profile', page(account, 'UserProfile')],
];
// Old page addresses keep working: they open the matching view and keep their query.
const moved = (path, view) => () => {
  const params = new URLSearchParams(useLocation().search);
  if (view) params.set('view', view);
  return <Navigate to={`/investigator/${path}?${params}`} replace />;
};
const INVESTIGATOR = [
  ['dashboard', page(() => import('./pages/investigator/Dashboard.jsx'), 'Dashboard')],
  ['upload', page(sections, 'UploadSection')],
  ['cases', page(sections, 'CasesSection')],
  ['cases/:caseId', page(cases, 'CaseDetails')],
  ['reports', page(() => import('./pages/investigator/Report.jsx'), 'Report')],
  ['alerts', page(signals, 'RiskAlerts')],
  ['notifications', page(() => import('./pages/investigator/Notifications.jsx'), 'Notifications')],
  ['rules', page(signals, 'FraudRules')],
  ['model', page(signals, 'ModelMonitoring')],
  ['profile', page(manage, 'InvestigatorProfile')],
  ['settings', page(manage, 'Settings')],
  ['complaints', moved('dashboard')],
  ['transactions', moved('upload', 'transactions')],
  ['mules', moved('upload', 'mules')],
  ['risk', moved('upload', 'risk')],
  ['network', moved('cases', 'network')],
  ['risk-alerts', moved('alerts')],
];

// UI check only. Your backend must still check the token and role on every request.
function Guard({ role }) {
  const session = getSession();
  return session?.role === role ? <Layout role={role} /> : <Navigate to={`/${role}/login`} replace />;
}

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
    <AnimatedBackground />
    <Suspense fallback={<p className="loading">Loading…</p>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/user/login" element={<UserLogin />} />
        <Route path="/register" element={<Register />} />
        <Route path="/investigator/login" element={<InvestigatorLogin />} />
        {[['user', USER], ['investigator', INVESTIGATOR]].map(([role, pages]) => (
          <Route key={role} path={`/${role}`} element={<Guard role={role} />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            {pages.map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}
          </Route>
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    </>
  );
}
