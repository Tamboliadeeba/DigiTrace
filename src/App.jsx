import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import InvestigatorLogin from './pages/InvestigatorLogin.jsx';
import InvestigatorDashboard from './pages/InvestigatorDashboard.jsx';
import SubmitComplaint from './pages/SubmitComplaint.jsx';
import UploadEvidence from './pages/UploadEvidence.jsx';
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
        {/* Add your existing /user/login and /user/dashboard routes here */}
        <Route path="/user/submit-complaint" element={
          <ProtectedRoute role="user"><SubmitComplaint /></ProtectedRoute>
        } />
        <Route path="/user/evidence" element={
          <ProtectedRoute role="user"><UploadEvidence /></ProtectedRoute>
        } />
        <Route path="*" element={<Navigate to="/investigator/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
