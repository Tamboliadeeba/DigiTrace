import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import UserLoginPage from './pages/UserLoginPage.jsx';
import MyComplaints from './complaints/MyComplaints.jsx';
import RequireUser from './auth/RequireUser.jsx';
import { ROUTES } from './routes.js';
import './styles.css';

const path = window.location.pathname.replace(/\/+$/, '') || '/';
createRoot(document.getElementById('root')).render(
  path === ROUTES.complaints ? <RequireUser><MyComplaints /></RequireUser>
    : path === ROUTES.user ? <UserLoginPage /> : <App />);
