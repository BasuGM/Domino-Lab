'use client';

import React, { Component, type ReactNode } from 'react';
import type { DominoTile } from '@/lib/domino-types';

export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export function PlanViewSvg({
  tiles,
  className,
  style,
  ariaLabel = 'Domino arrangement plan view',
}: {
  tiles: DominoTile[];
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}) {
  if (tiles.length === 0) {
    return (
      <div
        className={className}
        style={{
          display: 'grid',
          placeItems: 'center',
          background: '#f5f5f5',
          color: '#5c5c5c',
          fontSize: '14px',
          ...style,
        }}
      >
        Empty canvas
      </div>
    );
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const t of tiles) {
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.z < minZ) minZ = t.z;
    if (t.z > maxZ) maxZ = t.z;
  }
  const pad = 5;
  const vbX = minX - pad;
  const vbY = minZ - pad;
  const vbW = Math.max(10, maxX - minX + pad * 2);
  const vbH = Math.max(10, maxZ - minZ + pad * 2);

  return (
    <svg
      viewBox={`${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={ariaLabel}
      className={className}
      style={{ width: '100%', height: '100%', display: 'block', background: '#f5f5f5', ...style }}
    >
      {tiles.map((d) => (
        <rect
          key={d.id}
          transform={`translate(${d.x.toFixed(3)} ${d.z.toFixed(3)}) rotate(${((-d.yaw * 180) / Math.PI).toFixed(2)})`}
          x={(-d.dimensions.width / 2).toFixed(3)}
          y={(-d.dimensions.thickness / 2).toFixed(3)}
          width={d.dimensions.width.toFixed(3)}
          height={d.dimensions.thickness.toFixed(3)}
          rx={0.08}
          fill={d.color}
        />
      ))}
    </svg>
  );
}

interface ErrorBoundaryProps {
  tiles: DominoTile[];
  title?: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="region"
          aria-label="3D view unavailable"
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#f5f5f5',
            padding: '24px',
            gap: '12px',
          }}
        >
          <div style={{ width: 'min(420px, 100%)', aspectRatio: '4 / 3', borderRadius: '16px', overflow: 'hidden' }}>
            <PlanViewSvg tiles={this.props.tiles} ariaLabel={this.props.title ?? 'Arrangement plan view'} />
          </div>
          <p style={{ fontSize: '14px', color: '#4a4a4a', textAlign: 'center', maxWidth: '380px' }}>
            Interactive 3D physics is unavailable because WebGL could not initialize in this browser.
            Showing the arrangement plan view instead — the Gallery remains fully browsable.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
