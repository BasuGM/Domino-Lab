import React from 'react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { HeroSection } from '@/components/home/HeroSection';
import { BentoShowcase } from '@/components/home/BentoShowcase';
import { HowItWorksSection } from '@/components/home/HowItWorksSection';
import { SpacingExperiment } from '@/components/home/SpacingExperiment';
import { PaletteExplorer } from '@/components/home/PaletteExplorer';
import { ClosingCtaSection } from '@/components/home/ClosingCtaSection';

export default function HomePage() {
  return (
    <div className="frame-outer">
      <SiteHeader />
      <main className="chapters" style={{ paddingBottom: '96px' }}>
        <HeroSection />
        <BentoShowcase />
        <HowItWorksSection />
        <SpacingExperiment />
        <PaletteExplorer />
        <ClosingCtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}
