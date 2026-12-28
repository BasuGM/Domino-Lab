'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/lib/useReducedMotion';

const DRAW_TILES = Array.from({ length: 11 }, (_, i) => {
  const t = i / 10;
  const x = 34 + t * 232;
  const y = 104 + Math.sin(t * Math.PI * 1.65) * 32;
  const dy = Math.cos(t * Math.PI * 1.65) * 32 * Math.PI * 1.65;
  const angle = (Math.atan2(dy, 232) * 180) / Math.PI;
  const colors = [
    '#ff5548',
    '#ff7a35',
    '#ffaa30',
    '#ffd038',
    '#8ac460',
    '#48bb81',
    '#29b2b8',
    '#299df1',
    '#4c77e8',
    '#6551df',
    '#b456da',
  ];
  return { x, y, angle, color: colors[i] };
});

const COLOR_TILES = Array.from({ length: 10 }, (_, i) => {
  const t = i / 9;
  const x = 44 + t * 212;
  const y = 108 - Math.sin(t * Math.PI) * 24;
  const before = ['#cacbd1', '#b7b9c2', '#a5a7b2', '#9597a3', '#848693', '#777986', '#676977', '#555765', '#3e404d', '#252630'][i];
  const after = ['#ffdf76', '#ffc668', '#ffad5c', '#ff9452', '#ff7b4a', '#ff6446', '#f74e53', '#ee4062', '#e93574', '#d82b72'][i];
  return { x, y, before, after };
});

const FALL_TILES = Array.from({ length: 9 }, (_, i) => ({
  x: 42 + i * 26,
  angle: i < 8 ? 58 + i * 1.2 : 64,
  color: ['#ff5548', '#ff8e2b', '#ffce37', '#7bc45f', '#48bb81', '#299df1', '#5466e5', '#7f53dd', '#b456da'][i],
}));

export function HowItWorksSection() {
  const reducedMotion = useReducedMotion();
  const ref = useRef<HTMLElement | null>(null);
  const [triggered, setTriggered] = useState(false);

  useEffect(() => {
    if (reducedMotion) {
      setTriggered(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setTriggered(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setTriggered(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion]);

  return (
    <section ref={ref} aria-labelledby="how-heading">
      <div className="wrap">
        <div style={{ marginBottom: '32px', maxWidth: '580px' }}>
          <span className="capsule-sky" style={{ marginBottom: '14px' }}>
            How it works
          </span>
          <h2 id="how-heading" className="section-heading">
            From a line to a chain reaction.
          </h2>
        </div>

        <div className="gallery">
          {/* Card 1: Draw */}
          <article className="bento-card" style={{ justifyContent: 'flex-start' }}>
            <div
              className="bento-preview-frame"
              style={{ display: 'grid', placeItems: 'center', marginBottom: '20px' }}
            >
              <svg viewBox="0 0 300 210" width="100%" height="100%" role="img" aria-label="Guide stroke filling with aligned domino tiles">
                <path
                  d="M34 104 C 85 152, 130 150, 160 100 C 190 50, 228 60, 266 106"
                  fill="none"
                  stroke="#c8c8cf"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                  style={{
                    strokeDashoffset: triggered ? 0 : 320,
                    transition: reducedMotion ? 'none' : 'stroke-dashoffset 700ms ease',
                  }}
                />
                {DRAW_TILES.map((tile, idx) => (
                  <g
                    key={idx}
                    transform={`translate(${tile.x.toFixed(2)} ${tile.y.toFixed(2)}) rotate(${tile.angle.toFixed(2)})`}
                    style={{
                      opacity: triggered ? 1 : 0,
                      transition: reducedMotion
                        ? 'none'
                        : `opacity 180ms ease ${180 + idx * 70}ms`,
                    }}
                  >
                    <ellipse cx="2" cy="5" rx="6" ry="9" fill="rgba(21,21,21,0.08)" />
                    <rect
                      x="-4.5"
                      y="-11"
                      width="9"
                      height="22"
                      rx="2.6"
                      fill={tile.color}
                    />
                  </g>
                ))}
              </svg>
            </div>
            <h3 className="card-serif-title" style={{ marginBottom: '8px' }}>
              Draw any path
            </h3>
            <p style={{ fontSize: '15px', lineHeight: '23px', color: 'var(--ink-soft)' }}>
              Sketch freely, snap straight runs, or drop geometric curves. Tiles automatically align
              tangent to your stroke.
            </p>
          </article>

          {/* Card 2: Colour */}
          <article className="bento-card" style={{ justifyContent: 'flex-start' }}>
            <div
              className="bento-preview-frame"
              style={{ display: 'grid', placeItems: 'center', marginBottom: '20px' }}
            >
              <svg viewBox="0 0 300 210" width="100%" height="100%" role="img" aria-label="Travelling colour wave across dominoes">
                {COLOR_TILES.map((tile, idx) => (
                  <g key={idx} transform={`translate(${tile.x.toFixed(2)} ${tile.y.toFixed(2)})`}>
                    <ellipse cx="4" cy="24" rx="8" ry="4" fill="rgba(21,21,21,0.08)" />
                    <rect
                      x="-7"
                      y="-22"
                      width="14"
                      height="44"
                      rx="3.2"
                      fill={triggered ? tile.after : tile.before}
                      style={{
                        transition: reducedMotion
                          ? 'none'
                          : `fill 360ms ease ${140 + idx * 65}ms`,
                      }}
                    />
                  </g>
                ))}
              </svg>
            </div>
            <h3 className="card-serif-title" style={{ marginBottom: '8px' }}>
              Pick your palette
            </h3>
            <p style={{ fontSize: '15px', lineHeight: '23px', color: 'var(--ink-soft)' }}>
              Sweep any of eight palettes across your layout as a gradient, alternating rhythm, or
              custom matte colour.
            </p>
          </article>

          {/* Card 3: Push */}
          <article className="bento-card" style={{ justifyContent: 'flex-start' }}>
            <div
              className="bento-preview-frame"
              style={{ display: 'grid', placeItems: 'center', marginBottom: '20px' }}
            >
              <svg viewBox="0 0 300 210" width="100%" height="100%" role="img" aria-label="Side-on dominoes falling in a chain reaction">
                <line x1="22" y1="154" x2="278" y2="154" stroke="#e2e2e6" strokeWidth="1.5" />
                {FALL_TILES.map((tile, idx) => (
                  <g
                    key={idx}
                    style={{
                      transformBox: 'fill-box',
                      transformOrigin: 'center bottom',
                      transform: triggered ? `rotate(${tile.angle.toFixed(1)}deg)` : 'rotate(0deg)',
                      transition: reducedMotion
                        ? 'none'
                        : `transform 340ms cubic-bezier(0.32, 0.08, 0.24, 1) ${120 + idx * 95}ms`,
                    }}
                  >
                    <rect
                      x={tile.x - 4.5}
                      y={104}
                      width="9"
                      height="50"
                      rx="2.4"
                      fill={tile.color}
                    />
                  </g>
                ))}
              </svg>
            </div>
            <h3 className="card-serif-title" style={{ marginBottom: '8px' }}>
              Tip the first tile
            </h3>
            <p style={{ fontSize: '15px', lineHeight: '23px', color: 'var(--ink-soft)' }}>
              Real rigid-body collisions carry the wave through every curve, split, and simultaneous
              branch — then reset cleanly.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
