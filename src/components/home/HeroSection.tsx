'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Play, RotateCcw, ArrowRight, Gauge } from 'lucide-react';
import type {
  DominoTile,
  PlaybackMetrics,
  PlaybackSpeed,
  PlaybackStatus,
} from '@/lib/domino-types';
import { generatePresetPaths } from '@/lib/presets-bridge';
import { sitePath } from '@/lib/paths';
import { LazyDominoSimCanvas } from '@/components/three/LazyDominoCanvas';
import { PlanViewSvg } from '@/components/three/WebGLFallback';
import { useDominoStore } from '@/store/useDominoStore';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { dominoAudio } from '@/lib/audio';

const HERO_PRESETS = [
  { slug: 'rainbow-spiral', label: 'Spiral', pieces: 120 },
  { slug: 'double-wave', label: 'Double Wave', pieces: 100 },
  { slug: 'starburst', label: 'Starburst', pieces: 120 },
] as const;

type HeroSlug = (typeof HERO_PRESETS)[number]['slug'];

export function HeroSection() {
  const reducedMotion = useReducedMotion();
  const activeSimOwner = useDominoStore((s) => s.activeSimOwner);
  const setActiveSimOwner = useDominoStore((s) => s.setActiveSimOwner);

  const [heroSlug, setHeroSlug] = useState<HeroSlug>('rainbow-spiral');
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [slowMo, setSlowMo] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [posterError, setPosterError] = useState(false);
  const [playCmd, setPlayCmd] = useState(0);
  const [resetCmd, setResetCmd] = useState(0);
  const [manualTileId, setManualTileId] = useState<string | null>(null);
  const [manualNonce, setManualNonce] = useState(0);
  const [starterPos, setStarterPos] = useState<{ x: number; y: number } | null>(null);
  const [inView, setInView] = useState(true);

  const paths = useMemo(() => generatePresetPaths(heroSlug, undefined, 'hero'), [heroSlug]);
  const allTiles = useMemo(() => paths.flatMap((p) => p.tiles), [paths]);

  const [metrics, setMetrics] = useState<PlaybackMetrics>({
    fallen: 0,
    total: 120,
    elapsedSec: 0,
    percent: 0,
    startsCount: 1,
    firstStallIndex: null,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);

  // Claim active sim ownership when visible on Home
  useEffect(() => {
    setActiveSimOwner('hero');
    return () => {
      if (useDominoStore.getState().activeSimOwner === 'hero') {
        setActiveSimOwner(null);
      }
    };
  }, [setActiveSimOwner]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        setInView(visible);
        if (visible) {
          setActiveSimOwner('hero');
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [setActiveSimOwner]);

  // If another section claims simulation ownership (e.g. Spacing Demo), pause hero cleanly
  useEffect(() => {
    if (activeSimOwner && activeSimOwner !== 'hero' && status === 'playing') {
      setStatus('paused');
    }
  }, [activeSimOwner, status]);

  const handleSelectHeroPreset = (slug: HeroSlug) => {
    if (slug === heroSlug) return;
    setHeroSlug(slug);
    setStatus('idle');
    setManualTileId(null);
    setPosterError(false);
    const nextPaths = generatePresetPaths(slug, undefined, 'hero');
    setMetrics({
      fallen: 0,
      total: nextPaths.reduce((s, p) => s + p.tiles.length, 0),
      elapsedSec: 0,
      percent: 0,
      startsCount: nextPaths.length,
      firstStallIndex: null,
    });
  };

  const handleKnockOver = () => {
    dominoAudio.unlockFromGesture();
    setActiveSimOwner('hero');
    setManualTileId(null);
    if (status === 'idle') {
      setPlayCmd((c) => c + 1);
      setStatus('playing');
    } else if (status === 'paused') {
      setStatus('playing');
    } else if (status === 'finished') {
      setResetCmd((c) => c + 1);
      setPlayCmd((c) => c + 1);
      setStatus('resetting');
    }
  };

  const handleReset = () => {
    if (status === 'idle') return;
    setManualTileId(null);
    setResetCmd((c) => c + 1);
    setStatus('resetting');
  };

  const handleReplay = () => {
    dominoAudio.unlockFromGesture();
    setActiveSimOwner('hero');
    setManualTileId(null);
    setResetCmd((c) => c + 1);
    setPlayCmd((c) => c + 1);
    setStatus('resetting');
  };

  const handleTileClick = useCallback(
    (tile: DominoTile) => {
      dominoAudio.unlockFromGesture();
      setActiveSimOwner('hero');
      setManualTileId(tile.id);
      setManualNonce((n) => n + 1);
      setStatus('playing');
    },
    [setActiveSimOwner]
  );

  const speed: PlaybackSpeed = slowMo ? 0.5 : 1;
  const isCanvasActive = inView && (activeSimOwner === 'hero' || activeSimOwner === null);
  const showAnnotation = status === 'idle' && sceneReady && starterPos !== null;

  return (
    <section
      aria-label="Interactive domino hero"
      style={{
        paddingTop: 'clamp(6px, 1.4vh, 16px)',
        paddingBottom: 'clamp(16px, 2.6vh, 28px)',
      }}
    >
      <div className="wrap" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {/* Peach chapter capsule */}
        <span className="capsule-peach" style={{ marginBottom: '12px' }}>
          An interactive physics playground
        </span>

        {/* Two-line Newsreader 500 76/76px display headline breaking after "push." */}
        <h1
          className="display-hero"
          style={{
            textAlign: 'center',
            maxWidth: '820px',
            marginBottom: '12px',
          }}
        >
          One little push.
          <br />A spectacular mess.
        </h1>

        <p
          className="lead-copy"
          style={{
            textAlign: 'center',
            maxWidth: '520px',
            marginBottom: '20px',
          }}
        >
          Draw a path, pick your colours and see how far one push can go.
        </p>

        {/* Primary glossy halo action + secondary outline action */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            width: '100%',
            marginBottom: '4px',
          }}
        >
          <span className="halo">
            <button
              type="button"
              className="cta"
              onClick={handleKnockOver}
              disabled={status === 'resetting'}
              data-testid="hero-knock-btn"
            >
              <Play size={16} fill="currentColor" strokeWidth={0} aria-hidden="true" />
              {status === 'finished'
                ? 'Knock them over again'
                : status === 'playing'
                  ? 'Toppling…'
                  : status === 'resetting'
                    ? 'Resetting…'
                    : 'Knock them over'}
            </button>
          </span>

          <Link
            href={`/playground/?preset=${heroSlug}`}
            className="btn-outline"
            data-testid="hero-open-playground"
          >
            Open playground
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>

        {/* Seamless horizonless 3D stage (no enclosing white card) */}
        <div
          ref={stageRef}
          className="hero-stage"
          style={{
            position: 'relative',
            width: 'min(1060px, 100%)',
            height: 'clamp(285px, 40vh, 395px)',
            overflow: 'hidden',
          }}
        >
          {/* Pre-rendered static poster shown immediately with zero layout shift */}
          <div
            aria-hidden={sceneReady}
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              opacity: sceneReady && isCanvasActive ? 0 : 1,
              transition: reducedMotion ? 'none' : 'opacity 260ms ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {!posterError ? (
              <img
                src={sitePath(`/thumbnails/${heroSlug}.png`)}
                alt={`${HERO_PRESETS.find((h) => h.slug === heroSlug)?.label ?? 'Rainbow Spiral'} domino arrangement`}
                onError={() => setPosterError(true)}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            ) : (
              <div style={{ width: 'min(480px, 90%)', height: '100%' }}>
                <PlanViewSvg tiles={allTiles} ariaLabel="Domino arrangement preview" />
              </div>
            )}
          </div>

          {/* Interactive lazy-loaded 3D Rapier scene */}
          {isCanvasActive && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                opacity: sceneReady ? 1 : 0,
                transition: reducedMotion ? 'none' : 'opacity 260ms ease',
              }}
            >
              <LazyDominoSimCanvas
                paths={paths}
                status={status}
                speed={speed}
                cameraMode="isometric"
                cameraPreset="hero"
                reducedMotion={reducedMotion}
                backgroundColor="#f5f5f5"
                interactiveCamera
                playCommandId={playCmd}
                resetCommandId={resetCmd}
                manualPushTileId={manualTileId}
                manualPushNonce={manualNonce}
                onStatusChange={setStatus}
                onMetrics={setMetrics}
                onTileClick={handleTileClick}
                onSceneReady={() => setSceneReady(true)}
                onStarterScreenPos={setStarterPos}
              />
            </div>
          )}

          {/* Fine hand-drawn arrow annotation pointing to the outer starting tile (hidden once playing) */}
          {showAnnotation && starterPos && (
            <div
              aria-hidden="true"
              className="hero-annotation"
              style={{
                ['--ann-x' as string]: `${Math.round(starterPos.x + 10)}px`,
                ['--ann-y' as string]: `${Math.max(8, Math.round(starterPos.y - 46))}px`,
              }}
            >
              <svg width="30" height="22" viewBox="0 0 34 24" fill="none">
                <path
                  d="M31 4C21 4 12 9 5 19"
                  stroke="#4a4a4a"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <path
                  d="M4 13.5L4.8 19.5L10.8 18.2"
                  stroke="#4a4a4a"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Give it a push.</span>
            </div>
          )}
        </div>

        {/* Quiet control bar beneath the hero: arrangement switcher + slow motion + replay + live telemetry */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            marginTop: '4px',
          }}
        >
          <div className="segmented" role="group" aria-label="Choose hero arrangement">
            {HERO_PRESETS.map((item) => (
              <button
                key={item.slug}
                type="button"
                className="segmented-btn"
                aria-pressed={heroSlug === item.slug}
                onClick={() => handleSelectHeroPreset(item.slug)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn-outline btn-outline-sm"
            aria-pressed={slowMo}
            onClick={() => setSlowMo((s) => !s)}
            style={{
              background: slowMo ? '#151515' : '#ffffff',
              color: slowMo ? '#ffffff' : '#151515',
              borderColor: slowMo ? '#151515' : 'rgba(21,21,21,0.14)',
            }}
          >
            <Gauge size={14} aria-hidden="true" />
            {slowMo ? '0.5× Slow-mo' : 'Slow motion'}
          </button>

          {status !== 'idle' && (
            <>
              <button
                type="button"
                className="btn-outline btn-outline-sm"
                onClick={status === 'finished' ? handleReplay : handleReset}
                disabled={status === 'resetting'}
              >
                <RotateCcw size={14} aria-hidden="true" />
                {status === 'finished' ? 'Replay' : 'Reset'}
              </button>

              <span
                className="metrics"
                aria-live="polite"
                style={{
                  fontSize: '13px',
                  fontWeight: 500,
                  color: '#4a4a4a',
                  padding: '6px 12px',
                  borderRadius: '9999px',
                  background: '#ffffff',
                  border: '1px solid rgba(21,21,21,0.08)',
                }}
              >
                {metrics.fallen}/{metrics.total} fallen · {metrics.elapsedSec.toFixed(1)}s
              </span>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
