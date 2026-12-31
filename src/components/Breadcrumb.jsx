import { Link } from 'react-router-dom';
import { Home } from './Icons.jsx';

export default function Breadcrumb({ current = 'Submit Complaint' }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Home size={20} />
      <Link to="/user/dashboard">Dashboard</Link>
      <span>›</span>
      <b aria-current="page">{current}</b>
    </nav>
  );
}
