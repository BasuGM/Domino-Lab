'use client';

import React, { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Volume2, VolumeX, X } from 'lucide-react';
import { useDominoStore } from '@/store/useDominoStore';

export function DominoLogoMark({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `dl-bg-${uid}`;
  const rimId = `dl-rim-${uid}`;
  const clipId = `dl-clip-${uid}`;

  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0, display: 'block' }}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2a2a2d" />
          <stop offset="100%" stopColor="#111113" />
        </linearGradient>
        <linearGradient id={rimId} x1="0" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
        </linearGradient>
        <clipPath id={clipId}>
          <rect x="1" y="1" width="46" height="46" rx="12" />
        </clipPath>
      </defs>

      <rect
        x="1"
        y="1"
        width="46"
        height="46"
        rx="12"
        fill={`url(#${bgId})`}
        stroke={`url(#${rimId})`}
        strokeWidth="1.5"
      />

      <g clipPath={`url(#${clipId})`}>
        <ellipse cx="25" cy="37.2" rx="15" ry="2.2" fill="#000000" fillOpacity="0.45" />

        <g className="logo-tile logo-tile-1" transform="rotate(-7 12.5 35.5)">
          <rect x="8.5" y="12.5" width="8" height="23" rx="2.4" fill="#ff6355" />
          <circle cx="12.5" cy="18.2" r="1.25" fill="#151515" fillOpacity="0.38" />
          <line
            x1="10.2"
            y1="24"
            x2="14.8"
            y2="24"
            stroke="#151515"
            strokeOpacity="0.24"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <circle cx="12.5" cy="29.8" r="1.25" fill="#151515" fillOpacity="0.38" />
        </g>

        <g className="logo-tile logo-tile-2" transform="rotate(8 23.2 35.5)">
          <rect x="19.2" y="12.5" width="8" height="23" rx="2.4" fill="#ffc438" />
          <circle cx="23.2" cy="18.2" r="1.25" fill="#151515" fillOpacity="0.36" />
          <line
            x1="20.9"
            y1="24"
            x2="25.5"
            y2="24"
            stroke="#151515"
            strokeOpacity="0.22"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <circle cx="23.2" cy="29.8" r="1.25" fill="#151515" fillOpacity="0.36" />
        </g>

        <g className="logo-tile logo-tile-3" transform="rotate(24 33.8 35.5)">
          <rect x="29.8" y="12.5" width="8" height="23" rx="2.4" fill="#35a4f5" />
          <circle cx="33.8" cy="18.2" r="1.25" fill="#151515" fillOpacity="0.38" />
          <line
            x1="31.5"
            y1="24"
            x2="36.1"
            y2="24"
            stroke="#151515"
            strokeOpacity="0.24"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <circle cx="33.8" cy="29.8" r="1.25" fill="#151515" fillOpacity="0.38" />
        </g>
      </g>
    </svg>
  );
}

export function SiteHeader() {
  const pathname = usePathname() || '/';
  const normalized = pathname.replace(/\/$/, '') || '/';
  const muted = useDominoStore((s) => s.muted);
  const toggleMuted = useDominoStore((s) => s.toggleMuted);
  const [logoToppling, setLogoToppling] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const triggerLogoOnce = () => {
    if (logoToppling) return;
    setLogoToppling(true);
    window.setTimeout(() => setLogoToppling(false), 880);
  };

  const navItems = [
    { href: '/', label: 'Home', active: normalized === '/' },
    { href: '/playground/', label: 'Playground', active: normalized === '/playground' },
    { href: '/gallery/', label: 'Gallery', active: normalized === '/gallery' },
  ];

  return (
    <header className="site-header">
      <div className="wrap site-header-inner">
        <Link
          href="/"
          className={`logo-link${logoToppling ? ' is-toppling' : ''}`}
          onMouseEnter={triggerLogoOnce}
          onFocus={triggerLogoOnce}
          aria-label="DominoLab Home"
        >
          <DominoLogoMark />
          <span>DominoLab</span>
        </Link>

        <nav className="nav-links desktop-only" aria-label="Main navigation">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="nav-link"
              aria-current={item.active ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '10px',
            justifySelf: 'end',
          }}
        >
          <button
            type="button"
            className="btn-icon"
            onClick={toggleMuted}
            aria-label={muted ? 'Enable domino sound effects' : 'Mute domino sound effects'}
            aria-pressed={!muted}
            title={muted ? 'Sound off' : 'Sound on'}
          >
            {muted ? <VolumeX size={18} strokeWidth={2} /> : <Volume2 size={18} strokeWidth={2} />}
          </button>

          <Link href="/playground/" className="cta cta-sm desktop-only">
            Start building
          </Link>

          <button
            type="button"
            className="btn-icon mobile-only"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          role="dialog"
          aria-label="Mobile navigation"
          style={{
            position: 'fixed',
            inset: '68px 0 0 0',
            background: 'rgba(245, 245, 245, 0.98)',
            backdropFilter: 'blur(14px)',
            padding: '24px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            zIndex: 50,
          }}
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              style={{
                padding: '14px 16px',
                borderRadius: '14px',
                background: item.active ? '#ffffff' : 'transparent',
                fontSize: '18px',
                fontWeight: 600,
                color: '#151515',
              }}
              aria-current={item.active ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/playground/"
            className="cta"
            style={{ marginTop: '12px', width: '100%' }}
            onClick={() => setMenuOpen(false)}
          >
            Start building
          </Link>
        </div>
      )}
    </header>
  );
}
