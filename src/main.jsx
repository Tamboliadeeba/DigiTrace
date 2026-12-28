// STANDALONE TEST RUNNER ONLY. Do not copy this file into your existing project.
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import InvestigatorShell from './features/transaction-analysis/optional/InvestigatorShell';
import AlertsNotificationsPage from './features/alerts-notifications/AlertsNotificationsPage';
import SettingsPage from './features/settings/SettingsPage';
import { defaultViewPath } from './features/shared/preferences';
import { API_BASE_URL, ROUTES, session } from './features/transaction-analysis/config';

function TestLogin() {
  const [form, setForm] = useState({ investigatorId: '', password: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const submit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      localStorage.setItem('token', data.token);
      localStorage.setItem('role', data.role);
      localStorage.setItem('name', data.name);
      localStorage.setItem('investigatorId', form.investigatorId);
      // Only these pages exist in the test runner; unknown paths fall back to Transaction Analysis.
      navigate(defaultViewPath());
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 12, width: 280, margin: '15vh auto', fontFamily: 'sans-serif' }}>
      <h2>DigiTrace test login</h2>
      {Object.keys(form).map((k) => (
        <input key={k} required type={k === 'password' ? 'password' : 'text'} placeholder={k} value={form[k]}
          onChange={(e) => setForm({ ...form, [k]: e.target.value })} style={{ padding: 10 }} />
      ))}
      <button style={{ padding: 10 }}>Log in</button>
      {error && <p style={{ color: '#F5C84C' }}>{error}</p>}
    </form>
  );
}

function Protected({ page }) {
  const { role } = session.getUser();
  return session.getToken() && role === 'investigator' ? <InvestigatorShell key={page?.name} page={page} /> : <Navigate to={ROUTES.login} replace />;
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path={ROUTES.login} element={<TestLogin />} />
      <Route path={ROUTES.transactions} element={<Protected />} />
      <Route path={ROUTES.alerts} element={<Protected page={AlertsNotificationsPage} />} />
      <Route path={ROUTES.settings} element={<Protected page={SettingsPage} />} />
      <Route path="*" element={<Navigate to={ROUTES.transactions} replace />} />
    </Routes>
  </BrowserRouter>,
);
