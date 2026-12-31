import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { getToken, LOGIN_PATH } from './auth.js';

export default function ProtectedRoute({ role = 'investigator', children }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);
  return getToken(role) ? children : <Navigate to={LOGIN_PATH[role]} replace />;
}
