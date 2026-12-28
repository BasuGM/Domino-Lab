import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { PlaygroundClient } from '@/components/playground/PlaygroundClient';

export const metadata: Metadata = {
  title: 'Playground — DominoLab',
  description:
    'Draw custom domino paths, choose palettes and dimensions, and trigger real-time 3D Rapier physics cascades.',
};

export default function PlaygroundPage() {
  return (
    <Suspense
      fallback={
        <div
          className="studio"
          style={{
            background: '#f5f5f5',
            placeItems: 'center',
            color: '#5c5c5c',
            fontSize: '14px',
          }}
        >
          Loading studio…
        </div>
      }
    >
      <PlaygroundClient />
    </Suspense>
  );
}
