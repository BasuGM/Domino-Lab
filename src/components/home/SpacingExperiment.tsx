'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import type { DominoPath, PlaybackMetrics, PlaybackStatus } from '@/lib/domino-types';
import {
  DEFAULT_DIMENSIONS,
  computeTileColor,
} from '@/lib/presets-bridge';
import { LazyDominoSimCanvas } from '@/components/three/LazyDominoCanvas';
import { PlanViewSvg } from '@/components/three/WebGLFallback';
import { useDominoStore } from '@/store/useDominoStore';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { dominoAudio } from '@/lib/audio';

const PIECE_COUNT = 15;

function buildSpacingLine(heightCm: number, gapCm: number): DominoPath[] {
  const thickness = DEFAULT_DIMENSIONS.thickness;
  const width = DEFAULT_DIMENSIONS.width;
  const pitch = thickness + gapCm;
  const span = (PIECE_COUNT - 1) * pitch;
  const startX = -span / 2;

  const tiles = Array.from({ length: PIECE_COUNT }, (_, i) => ({
    id: `spacing-0-${i}`,
    pathId: 'spacing-0',
    indexInPath: i,
    x: startX + i * pitch,
    z: 0,
    yaw: Math.PI / 2, // Local +Z faces +X (left-to-right side-on fall)
    color: computeTileColor('Sunset', i / (PIECE_COUNT - 1), 'gradient', i),
    dimensions: { width, height: heightCm, thickness },
  }));

  return [
    {
      id: 'spacing-0',
      sourcePoints: tiles.map((t): [number, number] => [t.x, t.z]),
      loop: false,
      gap: gapCm,
      dimensions: { width, height: heightCm, thickness },
      palette: 'Sunset',
      colorMode: 'gradient',
      customColor: '#ff5945',
      tiles,
    },
  ];
}

export function SpacingExperiment() {
  const reducedMotion = useReducedMotion();
  const activeSimOwner = useDominoStore((s) => s.activeSimOwner);
  const setActiveSimOwner = useDominoStore((s) => s.setActiveSimOwner);

  const [heightCm, setHeightCm] = useState(4.0);
  const [gapCm, setGapCm] = useState(2.2);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [playCmd, setPlayCmd] = useState(0);
  const [resetCmd, setResetCmd] = useState(0);
  const [inView, setInView] = useState(false);

  const [metrics, setMetrics] = useState<PlaybackMetrics>({
    fallen: 0,
    total: PIECE_COUNT,
    elapsedSec: 0,
    percent: 0,
    startsCount: 1,
    firstStallIndex: null,
  });

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = panelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? false;
        setInView(visible);
        if (visible) {
          setActiveSimOwner('spacing');
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [setActiveSimOwner]);

  useEffect(() => {
    if (activeSimOwner && activeSimOwner !== 'spacing' && status === 'playing') {
      setStatus('paused');
    }
  }, [activeSimOwner, status]);

  const paths = useMemo(() => buildSpacingLine(heightCm, gapCm), [heightCm, gapCm]);
  const allTiles = useMemo(() => paths[0].tiles, [paths]);

  const locked = status === 'playing' || status === 'resetting';

  const handleHeightChange = (next: number) => {
    if (locked) return;
    setHeightCm(next);
    if (status !== 'idle') {
      setStatus('idle');
      setMetrics({
        fallen: 0,
        total: PIECE_COUNT,
        elapsedSec: 0,
        percent: 0,
        startsCount: 1,
        firstStallIndex: null,
      });
    }
  };

  const handleGapChange = (next: number) => {
    if (locked) return;
    setGapCm(next);
    if (status !== 'idle') {
      setStatus('idle');
      setMetrics({
        fallen: 0,
        total: PIECE_COUNT,
        elapsedSec: 0,
        percent: 0,
        startsCount: 1,
        firstStallIndex: null,
      });
    }
  };

  const handleTest = () => {
    dominoAudio.unlockFromGesture();
    setActiveSimOwner('spacing');
    if (status === 'finished') {
      setResetCmd((c) => c + 1);
      setPlayCmd((c) => c + 1);
      setStatus('resetting');
      return;
    }
    setPlayCmd((c) => c + 1);
    setStatus('playing');
  };

  const handleReset = () => {
    if (status === 'idle') return;
    setResetCmd((c) => c + 1);
    setStatus('resetting');
  };

  const isPartialResult = status === 'finished' && metrics.fallen < PIECE_COUNT;
  const isFullResult = status === 'finished' && metrics.fallen === PIECE_COUNT;
  const canvasActive = inView && activeSimOwner === 'spacing';

  return (
    <section aria-labelledby="spacing-heading">
      <div className="wrap">
        <div style={{ marginBottom: '28px', maxWidth: '580px' }}>
          <span className="capsule-peach" style={{ marginBottom: '14px' }}>
            Physics lab
          </span>
          <h2 id="spacing-heading" className="section-heading">
            How far is too far?
          </h2>
        </div>

        <div
          ref={panelRef}
          className="tile spacing-panel"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(240px, 320px) minmax(0, 1fr)',
            gap: '32px',
            alignItems: 'center',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.03)',
          }}
        >
          {/* Left Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <p style={{ fontSize: '15px', lineHeight: '23px', color: 'var(--ink-soft)' }}>
              Adjust tile height and clear gap, then run a real Rapier trial across 15 side-on
              dominoes.
            </p>

            {/* Height slider */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <label htmlFor="demo-height" style={{ fontWeight: 600, color: 'var(--ink-heading)' }}>
                  Domino height
                </label>
                <span className="metrics" style={{ color: 'var(--ink-soft)', fontWeight: 600 }}>
                  {heightCm.toFixed(1)} cm
                </span>
              </div>
              <input
                id="demo-height"
                type="range"
                className="studio-range"
                min={2.0}
                max={6.0}
                step={0.2}
                value={heightCm}
                disabled={locked}
                onChange={(e) => handleHeightChange(parseFloat(e.target.value))}
              />
            </div>

            {/* Clear gap slider */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <label htmlFor="demo-gap" style={{ fontWeight: 600, color: 'var(--ink-heading)' }}>
                  Clear gap
                </label>
                <span className="metrics" style={{ color: 'var(--ink-soft)', fontWeight: 600 }}>
                  {gapCm.toFixed(1)} cm
                </span>
              </div>
              <input
                id="demo-gap"
                type="range"
                className="studio-range"
                min={0.6}
                max={5.6}
                step={0.2}
                value={gapCm}
                disabled={locked}
                onChange={(e) => handleGapChange(parseFloat(e.target.value))}
              />
            </div>

            {/* Buttons */}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="cta cta-sm"
                onClick={handleTest}
                disabled={locked}
                data-testid="spacing-test-btn"
              >
                <Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                {status === 'playing' ? 'Testing…' : 'Test'}
              </button>
              <button
                type="button"
                className="btn-outline btn-outline-sm"
                onClick={handleReset}
                disabled={status === 'idle' || status === 'resetting'}
                data-testid="spacing-reset-btn"
              >
                <RotateCcw size={14} aria-hidden="true" />
                Reset
              </button>
            </div>

            {/* Measured telemetry */}
            <div
              className="metrics"
              aria-live="polite"
              data-testid="spacing-results"
              style={{
                padding: '14px 16px',
                borderRadius: '14px',
                background: 'var(--canvas)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                fontSize: '13px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--ink-muted)' }}>Fallen</span>
                <strong style={{ color: 'var(--ink-heading)' }}>
                  {metrics.fallen}/{PIECE_COUNT} ({metrics.percent}%)
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--ink-muted)' }}>Simulated time</span>
                <strong style={{ color: 'var(--ink-heading)' }}>
                  {metrics.elapsedSec.toFixed(2)}s
                </strong>
              </div>

              {isPartialResult && (
                <p
                  style={{
                    marginTop: '6px',
                    paddingTop: '8px',
                    borderTop: '1px solid var(--hairline)',
                    color: '#9a3412',
                    lineHeight: '19px',
                  }}
                >
                  Chain stopped before piece #{(metrics.firstStallIndex ?? metrics.fallen) + 1}. Try
                  a smaller clear gap or greater tile height.
                </p>
              )}

              {isFullResult && (
                <p
                  style={{
                    marginTop: '6px',
                    paddingTop: '8px',
                    borderTop: '1px solid var(--hairline)',
                    color: '#166534',
                    lineHeight: '19px',
                  }}
                >
                  All 15 pieces fell cleanly. Try widening the gap to find the tipping point.
                </p>
              )}
            </div>
          </div>

          {/* Right 15-Domino Side-on Real Rapier Stage */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: 'clamp(220px, 28vw, 310px)',
              borderRadius: '14px',
              overflow: 'hidden',
              background: '#f5f5f5',
            }}
          >
            {canvasActive ? (
              <LazyDominoSimCanvas
                paths={paths}
                status={status}
                speed={1}
                cameraMode="isometric"
                cameraPreset="side-on"
                reducedMotion={reducedMotion}
                backgroundColor="#f5f5f5"
                interactiveCamera={false}
                stallTileIndex={isPartialResult ? metrics.firstStallIndex : null}
                playCommandId={playCmd}
                resetCommandId={resetCmd}
                onStatusChange={setStatus}
                onMetrics={setMetrics}
              />
            ) : (
              <div style={{ width: '100%', height: '100%', padding: '24px' }}>
                <PlanViewSvg tiles={allTiles} ariaLabel="15 side-on dominoes spacing preview" />
              </div>
            )}

            {isPartialResult && metrics.firstStallIndex !== null && (
              <div
                style={{
                  position: 'absolute',
                  top: '12px',
                  right: '12px',
                  padding: '5px 10px',
                  borderRadius: '999px',
                  background: '#fef2f2',
                  border: '1px solid rgba(220,38,38,0.22)',
                  color: '#b91c1c',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                Stopped at #{metrics.firstStallIndex + 1}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
