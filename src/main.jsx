import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import UserLoginPage from './pages/UserLoginPage.jsx';
import MyComplaints from './complaints/MyComplaints.jsx';
import RequireUser from './auth/RequireUser.jsx';
import HelpSupport from './help/HelpSupport.jsx';
import UserProfile from './profile/UserProfile.jsx';
import NetworkPage from './network/NetworkPage.jsx';
import RiskPage from './risk/RiskPage.jsx';
import { ROUTES } from './routes.js';
import './styles.css';

const path = window.location.pathname.replace(/\/+$/, '') || '/';
createRoot(document.getElementById('root')).render(
  path === ROUTES.risk ? <RiskPage />
    : path === ROUTES.network ? <NetworkPage />
    : path === ROUTES.profile ? <RequireUser><UserProfile /></RequireUser>
    : path === ROUTES.help ? <RequireUser><HelpSupport /></RequireUser>
    : path === ROUTES.complaints ? <RequireUser><MyComplaints /></RequireUser>
    : path === ROUTES.user ? <UserLoginPage /> : <App />);
