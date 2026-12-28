'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { computeTileColor } from '@/lib/presets-bridge';

const LEFT_TRAIL = Array.from({ length: 12 }, (_, i) => {
  const t = i / 11;
  const x = 18 + t * 210;
  const y = 210 - Math.sin(t * Math.PI * 0.85) * 140;
  const angle = -36 + t * 54;
  return { x, y, angle, color: computeTileColor('Rainbow', t * 0.45, 'gradient', i) };
});

const RIGHT_TRAIL = Array.from({ length: 12 }, (_, i) => {
  const t = i / 11;
  const x = 982 - t * 210;
  const y = 210 - Math.sin(t * Math.PI * 0.85) * 140;
  const angle = 36 - t * 54;
  return { x, y, angle, color: computeTileColor('Rainbow', 0.55 + t * 0.45, 'gradient', i) };
});

export function ClosingCtaSection() {
  return (
    <section aria-labelledby="closing-heading">
      <div className="wrap">
        <div
          className="tile"
          style={{
            position: 'relative',
            overflow: 'hidden',
            paddingBlock: 'clamp(48px, 7vw, 76px)',
            paddingInline: 'clamp(20px, 4vw, 48px)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.03)',
          }}
        >
          {/* Decorative curved domino trails framing the CTA */}
          <svg
            viewBox="0 0 1000 260"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              opacity: 0.72,
            }}
          >
            {[...LEFT_TRAIL, ...RIGHT_TRAIL].map((tile, idx) => (
              <g
                key={idx}
                transform={`translate(${tile.x.toFixed(1)} ${tile.y.toFixed(1)}) rotate(${tile.angle.toFixed(1)})`}
              >
                <ellipse cx="3" cy="14" rx="7" ry="4" fill="rgba(21,21,21,0.07)" />
                <rect x="-5" y="-14" width="10" height="28" rx="3" fill={tile.color} />
              </g>
            ))}
          </svg>

          <div style={{ position: 'relative', zIndex: 2, maxWidth: '520px' }}>
            <h2 id="closing-heading" className="closing-heading" style={{ marginBottom: '14px' }}>
              Your turn to make a mess.
            </h2>
            <p className="lead-copy" style={{ marginBottom: '28px' }}>
              Open the studio, sketch a curve from scratch, or remix any of the twelve arrangements.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span className="halo halo-sunset">
                <Link href="/playground/" className="cta">
                  Open Playground
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </span>
              <Link href="/gallery/" className="btn-outline">
                Browse Gallery
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
