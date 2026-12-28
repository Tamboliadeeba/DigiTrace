import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { getToken } from './auth.js';

export default function ProtectedRoute({ children }) {
  const [, tick] = useState(0);
  useEffect(() => {
    // re-check expiry while the page is open
    const id = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);
  return getToken() ? children : <Navigate to="/investigator/login" replace />;
}
