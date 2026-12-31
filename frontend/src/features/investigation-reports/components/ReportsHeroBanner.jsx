import React from 'react';
import Icon from '../../mule-detection/components/Icon';
import { HeroArt } from '../../mule-detection/components/MuleDetectionHero';

export default function ReportsHeroBanner() {
  return (
    <section className="mdd-hero">
      <div className="mdd-hero-icon"><Icon name="file" size={66} /></div>
      <div className="mdd-hero-text">
        <h1>Investigation <em>Reports</em></h1>
        <p>Review, generate and manage financial investigation reports.</p>
      </div>
      <HeroArt />
    </section>
  );
}
