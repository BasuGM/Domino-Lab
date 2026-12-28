'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import type { PaletteName } from '@/lib/domino-types';
import {
  PALETTES,
  PALETTE_NAMES,
  computeTileColor,
} from '@/lib/presets-bridge';
import { useReducedMotion } from '@/lib/useReducedMotion';

const ARC_COUNT = 30;

const ARC_SLOTS = Array.from({ length: ARC_COUNT }, (_, i) => {
  const t = i / (ARC_COUNT - 1);
  // Shallow studio arc spanning x: 52..908, curving gently in depth
  const x = 56 + t * 848;
  const arcDepth = Math.sin(t * Math.PI);
  const y = 174 - arcDepth * 52;
  const scale = 0.88 + arcDepth * 0.14;
  const tilt = (t - 0.5) * 14;
  return { i, t, x, y, scale, tilt };
});

export function PaletteExplorer() {
  const reducedMotion = useReducedMotion();
  const [selected, setSelected] = useState<PaletteName>('Rainbow');

  return (
    <section aria-labelledby="palette-heading">
      <div className="wrap">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '20px',
            marginBottom: '28px',
          }}
        >
          <div>
            <span className="capsule-mint" style={{ marginBottom: '14px' }}>
              Colour studio
            </span>
            <h2 id="palette-heading" className="section-heading">
              Find your colours.
            </h2>
          </div>

          <Link
            href={`/playground/?palette=${encodeURIComponent(selected)}`}
            className="cta cta-sm"
            data-testid="palette-use-btn"
          >
            Use {selected} palette
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div
          className="tile"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.03)',
          }}
        >
          {/* 30 bevelled dominoes on a shallow arc with 500-900ms travelling colour wave */}
          <div
            style={{
              width: '100%',
              borderRadius: '14px',
              background: '#f5f5f5',
              padding: '12px 8px 4px',
              overflow: 'hidden',
            }}
          >
            <svg
              viewBox="0 0 960 220"
              role="img"
              aria-label={`30 dominoes arranged on a shallow arc in the ${selected} palette`}
              style={{ display: 'block', width: '100%', height: 'auto' }}
            >
              <defs>
                <linearGradient id="domino-matte-sheen" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
                  <stop offset="48%" stopColor="#ffffff" stopOpacity="0.02" />
                  <stop offset="100%" stopColor="#000000" stopOpacity="0.16" />
                </linearGradient>
              </defs>

              {ARC_SLOTS.map(({ i, t, x, y, scale, tilt }) => {
                const hex = computeTileColor(selected, t, 'gradient', i);
                const delayMs = reducedMotion ? 0 : Math.round(t * 540);
                return (
                  <g
                    key={i}
                    transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(3)}) rotate(${tilt.toFixed(1)})`}
                  >
                    {/* Soft floor contact shadow */}
                    <ellipse cx="4" cy="40" rx="10" ry="4.2" fill="rgba(21,21,21,0.10)" />
                    {/* Side bevel extrusion */}
                    <rect
                      x="-7"
                      y="-38"
                      width="17"
                      height="76"
                      rx="4.2"
                      fill={hex}
                      style={{
                        filter: 'brightness(0.84)',
                        transition: reducedMotion
                          ? 'none'
                          : `fill 280ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`,
                      }}
                    />
                    {/* Front matte bevelled face */}
                    <rect
                      x="-9"
                      y="-38"
                      width="16"
                      height="76"
                      rx="4"
                      fill={hex}
                      stroke={hex === '#fafafa' ? 'rgba(21,21,21,0.12)' : 'rgba(255,255,255,0.18)'}
                      strokeWidth="0.7"
                      style={{
                        transition: reducedMotion
                          ? 'none'
                          : `fill 280ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`,
                      }}
                    />
                    <rect
                      x="-9"
                      y="-38"
                      width="16"
                      height="76"
                      rx="4"
                      fill="url(#domino-matte-sheen)"
                      pointerEvents="none"
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* 8 Named Swatches with accessible names & visible selection mark */}
          <div
            role="radiogroup"
            aria-label="Choose a domino colour palette"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(124px, 1fr))',
              gap: '10px',
            }}
          >
            {PALETTE_NAMES.map((name) => {
              const isSelected = selected === name;
              const colors = PALETTES[name];
              return (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`${name} palette`}
                  onClick={() => setSelected(name)}
                  data-testid={`swatch-${name.toLowerCase()}`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    padding: '12px',
                    borderRadius: '14px',
                    background: isSelected ? '#151515' : 'var(--canvas)',
                    color: isSelected ? '#ffffff' : 'var(--ink-heading)',
                    border: isSelected
                      ? '2px solid #151515'
                      : '2px solid transparent',
                    textAlign: 'left',
                    transition: 'background-color 160ms ease, transform 150ms ease',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                    }}
                  >
                    <span style={{ fontSize: '14px', fontWeight: 600 }}>{name}</span>
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '999px',
                          background: '#ffffff',
                          color: '#151515',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '3px', height: '8px', width: '100%' }}>
                    {colors.map((hex, idx) => (
                      <span
                        key={idx}
                        style={{
                          flex: 1,
                          borderRadius: '4px',
                          background: hex,
                          border:
                            hex === '#fafafa' ? '1px solid rgba(21,21,21,0.16)' : 'none',
                        }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
