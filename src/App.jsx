import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import InvestigatorLogin from './pages/InvestigatorLogin.jsx';
import InvestigatorDashboard from './pages/InvestigatorDashboard.jsx';
import ProtectedRoute from './auth/ProtectedRoute.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Existing project: add your landing page route and keep these two */}
        <Route path="/investigator/login" element={<InvestigatorLogin />} />
        <Route path="/investigator/dashboard" element={
          <ProtectedRoute><InvestigatorDashboard /></ProtectedRoute>
        } />
        <Route path="*" element={<Navigate to="/investigator/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
