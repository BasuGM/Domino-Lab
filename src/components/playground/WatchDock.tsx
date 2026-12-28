'use client';

import React from 'react';
import {
  Camera,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CameraMode, PlaybackSpeed } from '@/lib/domino-types';
import { PLAYBACK_SPEEDS } from '@/lib/presets-bridge';
import { useDominoStore } from '@/store/useDominoStore';

const CAMERAS: Array<{ id: CameraMode; label: string }> = [
  { id: 'isometric', label: 'Iso' },
  { id: 'top', label: 'Top' },
  { id: 'cinematic', label: 'Follow' },
];

export function WatchDock() {
  const playbackStatus = useDominoStore((s) => s.playbackStatus);
  const speed = useDominoStore((s) => s.speed);
  const cameraMode = useDominoStore((s) => s.cameraMode);
  const metrics = useDominoStore((s) => s.metrics);
  const muted = useDominoStore((s) => s.muted);
  const paths = useDominoStore((s) => s.paths);

  const triggerPlay = useDominoStore((s) => s.triggerPlay);
  const triggerPause = useDominoStore((s) => s.triggerPause);
  const triggerReset = useDominoStore((s) => s.triggerReset);
  const setSpeed = useDominoStore((s) => s.setSpeed);
  const setCameraMode = useDominoStore((s) => s.setCameraMode);
  const toggleMuted = useDominoStore((s) => s.toggleMuted);

  const totalPieces = paths.reduce((sum, p) => sum + p.tiles.length, 0);
  const isPlaying = playbackStatus === 'playing';
  const isResetting = playbackStatus === 'resetting';

  const cycleSpeed = () => {
    const idx = PLAYBACK_SPEEDS.indexOf(speed);
    const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    setSpeed(next);
  };

  const cycleCamera = () => {
    const idx = CAMERAS.findIndex((c) => c.id === cameraMode);
    const next = CAMERAS[(idx + 1) % CAMERAS.length];
    setCameraMode(next.id);
  };

  const activeCameraLabel = CAMERAS.find((c) => c.id === cameraMode)?.label ?? 'Iso';

  return (
    <div
      role="region"
      aria-label="Playback and camera dock"
      style={{
        height: '56px',
        maxWidth: 'calc(100vw - 24px)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '0 8px',
        borderRadius: '9999px',
        background: 'rgba(255, 255, 255, 0.94)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        boxShadow: 'var(--shadow-level-5)',
        border: '1px solid rgba(21, 21, 21, 0.08)',
      }}
    >
      {/* Reset */}
      <button
        type="button"
        className="btn-icon"
        style={{ width: '36px', height: '36px', minWidth: '36px', minHeight: '36px' }}
        onClick={triggerReset}
        disabled={playbackStatus === 'idle' || isResetting}
        aria-label="Reset dominoes to starting positions"
        title="Reset"
      >
        <RotateCcw size={16} />
      </button>

      {/* Play / Pause */}
      <button
        type="button"
        onClick={isPlaying ? triggerPause : triggerPlay}
        disabled={totalPieces === 0 || isResetting}
        aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
        className="cta cta-sm"
        style={{ minHeight: '38px', padding: '0 14px' }}
        data-testid="dock-play-btn"
      >
        {isPlaying ? (
          <>
            <Pause size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
            <span>Pause</span>
          </>
        ) : (
          <>
            <Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
            <span>{playbackStatus === 'paused' ? 'Resume' : 'Play'}</span>
          </>
        )}
      </button>

      <div style={{ width: '1px', height: '22px', background: 'var(--hairline)', flexShrink: 0 }} />

      {/* Desktop Speed 0.25x / 0.5x / 1x / 2x */}
      <div
        role="group"
        aria-label="Simulation speed"
        className="desktop-only"
        style={{ alignItems: 'center', gap: '2px' }}
      >
        {PLAYBACK_SPEEDS.map((sp: PlaybackSpeed) => (
          <button
            key={sp}
            type="button"
            aria-pressed={speed === sp}
            onClick={() => setSpeed(sp)}
            className="metrics"
            style={{
              height: '30px',
              padding: '0 8px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 600,
              background: speed === sp ? '#151515' : 'transparent',
              color: speed === sp ? '#ffffff' : 'var(--ink-muted)',
            }}
          >
            {sp}×
          </button>
        ))}
      </div>

      {/* Mobile compact speed cycle button */}
      <button
        type="button"
        className="mobile-only metrics"
        onClick={cycleSpeed}
        aria-label={`Simulation speed ${speed}x, tap to change`}
        style={{
          height: '32px',
          padding: '0 10px',
          borderRadius: '999px',
          fontSize: '12px',
          fontWeight: 600,
          background: 'var(--chip-fill)',
          color: '#151515',
          alignItems: 'center',
        }}
      >
        {speed}×
      </button>

      <div
        className="desktop-only"
        style={{ width: '1px', height: '22px', background: 'var(--hairline)', flexShrink: 0 }}
      />

      {/* Desktop Camera modes */}
      <div
        role="group"
        aria-label="Camera angle"
        className="desktop-only"
        style={{ alignItems: 'center', gap: '2px' }}
      >
        <Camera
          size={14}
          style={{ color: 'var(--ink-muted)', marginRight: '4px' }}
          aria-hidden="true"
        />
        {CAMERAS.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={cameraMode === c.id}
            onClick={() => setCameraMode(c.id)}
            style={{
              height: '30px',
              padding: '0 9px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 600,
              background: cameraMode === c.id ? 'var(--chip-fill)' : 'transparent',
              color: cameraMode === c.id ? '#151515' : 'var(--ink-muted)',
            }}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Mobile compact camera cycle button */}
      <button
        type="button"
        className="mobile-only"
        onClick={cycleCamera}
        aria-label={`Camera mode ${activeCameraLabel}, tap to change`}
        style={{
          height: '32px',
          padding: '0 9px',
          borderRadius: '999px',
          fontSize: '12px',
          fontWeight: 600,
          background: 'var(--chip-fill)',
          color: '#151515',
          alignItems: 'center',
          gap: '4px',
        }}
      >
        <Camera size={13} aria-hidden="true" />
        <span>{activeCameraLabel}</span>
      </button>

      <div style={{ width: '1px', height: '22px', background: 'var(--hairline)', flexShrink: 0 }} />

      {/* Compact live metrics */}
      <div
        className="metrics"
        aria-live="polite"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '12px',
          fontWeight: 600,
          color: 'var(--ink-body)',
          whiteSpace: 'nowrap',
          padding: '0 2px',
        }}
      >
        <span>
          {metrics.fallen}/{totalPieces}
        </span>
        <span className="desktop-only" style={{ color: 'var(--ink-muted)' }}>
          {metrics.elapsedSec.toFixed(1)}s
        </span>
        <span className="desktop-only" style={{ color: 'var(--ink-muted)' }}>
          {metrics.percent}%
        </span>
        {paths.length > 1 && (
          <span
            className="desktop-only"
            title={`${paths.length} simultaneous starting tiles on Play`}
            style={{
              fontSize: '11px',
              padding: '2px 7px',
              borderRadius: '999px',
              background: 'var(--label-peach)',
              color: '#151515',
            }}
          >
            {paths.length} starts
          </span>
        )}
      </div>

      {/* Sound toggle */}
      <button
        type="button"
        className="btn-icon"
        onClick={toggleMuted}
        aria-label={muted ? 'Enable sound' : 'Mute sound'}
        aria-pressed={!muted}
        title={muted ? 'Sound off' : 'Sound on'}
        style={{ width: '34px', height: '34px', minWidth: '34px', minHeight: '34px' }}
      >
        {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
      </button>
    </div>
  );
}
