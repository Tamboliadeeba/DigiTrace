import { Bell, ChevronRight, House } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../transaction-analysis/config';
import { HeroArt } from '../../transaction-analysis/components/TransactionAnalysisHero';

export default function AlertsHeroBanner() {
  return (
    <>
      <nav className="dt-breadcrumb" aria-label="Breadcrumb">
        <Link to={ROUTES.dashboard}><House size={18} /> Home</Link>
        <ChevronRight size={16} className="dt-cyan" />
        <span>Alerts &amp; Notifications</span>
      </nav>
      <section className="dt-card dt-hero">
        <div className="dt-hero-icon" aria-hidden="true"><Bell size={66} strokeWidth={1.7} /></div>
        <div className="dt-hero-text">
          <h1>Alerts &amp; <span>Notifications</span></h1>
          <p>Monitor important fraud detection alerts, suspicious activity and investigation updates.</p>
        </div>
        <HeroArt />
      </section>
    </>
  );
}
