import React from 'react';
import type { Metadata } from 'next';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { GalleryClient } from '@/components/gallery/GalleryClient';

export const metadata: Metadata = {
  title: 'Gallery — DominoLab',
  description:
    'Explore twelve physics-validated domino arrangements and remix any of them directly in the DominoLab Playground.',
};

export default function GalleryPage() {
  return (
    <div className="frame-outer">
      <SiteHeader />
      <GalleryClient />
      <SiteFooter />
    </div>
  );
}
