// Temporary page so that login has somewhere to go. Replace with the real dashboard.
import { useNavigate } from 'react-router-dom';
import { clearSession, getName } from '../auth/auth.js';

export default function InvestigatorDashboard() {
  const navigate = useNavigate();
  return (
    <main style={{ minHeight: '100vh', padding: 40, background: '#071B38', color: '#FFFFFF' }}>
      <h1>Investigator Dashboard</h1>
      <p>Welcome, {getName()}</p>
      <button onClick={() => { clearSession(); navigate('/investigator/login'); }}>Logout</button>
    </main>
  );
}
