'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { DominoLogoMark } from './SiteHeader';
import { useDominoStore } from '@/store/useDominoStore';
import { ConfirmModal } from './playground/ConfirmModal';

export function SiteFooter() {
  const muted = useDominoStore((s) => s.muted);
  const toggleMuted = useDominoStore((s) => s.toggleMuted);
  const resetToFreshStarter = useDominoStore((s) => s.resetToFreshStarter);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  return (
    <footer
      style={{
        background: 'var(--soft)',
        borderTop: '1px solid var(--hairline)',
        paddingBlock: '36px',
      }}
    >
      <div
        className="wrap"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <DominoLogoMark />
          <span
            style={{
              fontFamily: 'var(--display)',
              fontWeight: 500,
              fontSize: '19px',
              color: 'var(--ink-heading)',
            }}
          >
            DominoLab
          </span>
        </div>

        <nav
          aria-label="Footer navigation"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '22px',
            fontSize: '15px',
            color: 'var(--ink-muted)',
          }}
        >
          <Link href="/" style={{ fontWeight: 500 }}>
            Home
          </Link>
          <Link href="/playground/" style={{ fontWeight: 500 }}>
            Playground
          </Link>
          <Link href="/gallery/" style={{ fontWeight: 500 }}>
            Gallery
          </Link>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-soft"
            onClick={toggleMuted}
            aria-pressed={!muted}
            aria-label={muted ? 'Enable sound effects' : 'Mute sound effects'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            <span>{muted ? 'Sound off' : 'Sound on'}</span>
          </button>

          <button
            type="button"
            className="btn-soft"
            onClick={() => setConfirmOpen(true)}
            data-testid="footer-reset-workspace"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>{resetDone ? 'Workspace reset' : 'Reset saved workspace'}</span>
          </button>
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Reset your saved workspace?"
        description="This clears your locally saved Playground layout and restores the default 40-piece gentle curve."
        confirmLabel="Reset workspace"
        danger
        onConfirm={() => {
          resetToFreshStarter();
          setConfirmOpen(false);
          setResetDone(true);
          window.setTimeout(() => setResetDone(false), 3000);
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </footer>
  );
}
