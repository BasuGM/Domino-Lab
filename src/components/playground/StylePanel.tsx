'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Trash2, X } from 'lucide-react';
import type { ColorMode, PaletteName } from '@/lib/domino-types';
import {
  DOMINO_LIMIT,
  PALETTES,
  PALETTE_NAMES,
  polylineLength,
} from '@/lib/presets-bridge';
import { useDominoStore } from '@/store/useDominoStore';

function PairedNumberSlider({
  id,
  label,
  unit,
  value,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  onChange: (val: number) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <label
          htmlFor={id}
          style={{ fontSize: '13px', fontWeight: 500, color: 'var(--ink-soft)' }}
        >
          {label}
        </label>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <input
            aria-label={`${label} numeric value (${unit})`}
            type="number"
            min={min}
            max={max}
            step={step}
            value={Number(value.toFixed(2))}
            disabled={disabled}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              if (Number.isFinite(parsed)) {
                onChange(Math.max(min, Math.min(max, parsed)));
              }
            }}
            className="metrics"
            style={{
              width: '56px',
              height: '28px',
              padding: '0 6px',
              borderRadius: '8px',
              border: '1px solid var(--hairline)',
              background: 'var(--field)',
              fontSize: '13px',
              textAlign: 'right',
              color: 'var(--ink-heading)',
            }}
          />
          <span style={{ fontSize: '12px', color: 'var(--ink-muted)', minWidth: '18px' }}>
            {unit}
          </span>
        </div>
      </div>
      <input
        id={id}
        type="range"
        className="studio-range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}

export function StylePanel({
  onRequestClear,
  onPaletteWave,
  isMobileSheet = false,
  onCloseMobile,
}: {
  onRequestClear: () => void;
  onPaletteWave: () => void;
  isMobileSheet?: boolean;
  onCloseMobile?: () => void;
}) {
  const paths = useDominoStore((s) => s.paths);
  const palette = useDominoStore((s) => s.palette);
  const colorMode = useDominoStore((s) => s.colorMode);
  const customColor = useDominoStore((s) => s.customColor);
  const dimensions = useDominoStore((s) => s.dimensions);
  const gap = useDominoStore((s) => s.gap);
  const physics = useDominoStore((s) => s.physics);
  const playbackStatus = useDominoStore((s) => s.playbackStatus);

  const setPalette = useDominoStore((s) => s.setPalette);
  const setColorMode = useDominoStore((s) => s.setColorMode);
  const setCustomColor = useDominoStore((s) => s.setCustomColor);
  const setDimensions = useDominoStore((s) => s.setDimensions);
  const setGap = useDominoStore((s) => s.setGap);
  const setPhysics = useDominoStore((s) => s.setPhysics);

  const [physicsOpen, setPhysicsOpen] = useState(false);

  const totalPieces = paths.reduce((sum, p) => sum + p.tiles.length, 0);
  const totalLengthCm = paths.reduce(
    (sum, p) => sum + polylineLength(p.sourcePoints, p.loop),
    0
  );
  const editingLocked = playbackStatus !== 'idle';

  const colorModes: Array<{ id: ColorMode; label: string }> = [
    { id: 'gradient', label: 'Gradient' },
    { id: 'solid', label: 'Solid' },
    { id: 'alternating', label: 'Alternating' },
    { id: 'custom', label: 'Custom' },
  ];

  const handlePaletteSelect = (name: PaletteName) => {
    setPalette(name);
    onPaletteWave();
  };

  return (
    <aside
      aria-label="Style and dimensions inspector"
      style={{
        width: isMobileSheet ? '100%' : '280px',
        maxHeight: isMobileSheet ? '68dvh' : 'calc(100dvh - 88px)',
        overflowY: 'auto',
        background: 'rgba(255, 255, 255, 0.94)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        borderRadius: isMobileSheet ? '20px 20px 0 0' : '20px',
        padding: '20px',
        boxShadow: 'var(--shadow-level-5)',
        border: '1px solid rgba(21, 21, 21, 0.06)',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
      }}
    >
      {isMobileSheet && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: '4px',
          }}
        >
          <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--ink-heading)' }}>
            Style &amp; Dimensions
          </span>
          <button
            type="button"
            className="btn-icon"
            onClick={onCloseMobile}
            aria-label="Close style panel"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Palettes */}
      <section aria-label="Colour palettes">
        <div
          style={{
            fontSize: '12px',
            fontWeight: 600,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: 'var(--ink-muted)',
            marginBottom: '10px',
          }}
        >
          Palette
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '6px',
          }}
        >
          {PALETTE_NAMES.map((name) => {
            const active = palette === name && colorMode !== 'custom';
            const swatches = PALETTES[name];
            return (
              <button
                key={name}
                type="button"
                onClick={() => handlePaletteSelect(name)}
                aria-pressed={active}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px',
                  padding: '8px 9px',
                  borderRadius: '11px',
                  background: active ? '#151515' : 'var(--field)',
                  color: active ? '#ffffff' : 'var(--ink-body)',
                  border: active ? '1px solid #151515' : '1px solid var(--hairline)',
                  textAlign: 'left',
                  transition: 'background-color 150ms ease',
                }}
              >
                <span style={{ fontSize: '12px', fontWeight: 600, lineHeight: '14px' }}>
                  {name}
                </span>
                <span style={{ display: 'flex', gap: '2px', height: '6px', width: '100%' }}>
                  {swatches.slice(0, 5).map((hex, i) => (
                    <span
                      key={i}
                      style={{
                        flex: 1,
                        borderRadius: '3px',
                        background: hex,
                        border: hex === '#fafafa' ? '1px solid rgba(0,0,0,0.12)' : 'none',
                      }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        {/* Colour mode pills */}
        <div
          role="group"
          aria-label="Colour mode"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '4px',
            marginTop: '10px',
            padding: '3px',
            borderRadius: '12px',
            background: 'var(--chip-fill)',
          }}
        >
          {colorModes.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={colorMode === m.id}
              onClick={() => {
                setColorMode(m.id);
                onPaletteWave();
              }}
              style={{
                padding: '6px 2px',
                borderRadius: '9px',
                fontSize: '11px',
                fontWeight: 600,
                background: colorMode === m.id ? '#ffffff' : 'transparent',
                color: colorMode === m.id ? '#151515' : 'var(--ink-muted)',
                boxShadow: colorMode === m.id ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {colorMode === 'custom' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: '10px',
              padding: '8px 10px',
              borderRadius: '10px',
              background: 'var(--field)',
              border: '1px solid var(--hairline)',
            }}
          >
            <label htmlFor="custom-domino-color" style={{ fontSize: '13px', color: 'var(--ink-soft)' }}>
              Custom tile colour
            </label>
            <input
              id="custom-domino-color"
              type="color"
              value={customColor}
              onChange={(e) => setCustomColor(e.target.value)}
              style={{
                width: '32px',
                height: '26px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
              }}
            />
          </div>
        )}
      </section>

      <hr style={{ border: 0, borderTop: '1px solid var(--hairline)', margin: 0 }} />

      {/* Dimensions & Spacing */}
      <section aria-label="Tile dimensions and spacing" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span
            style={{
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: 'var(--ink-muted)',
            }}
          >
            Dimensions
          </span>
          {editingLocked && (
            <span style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>Reset to edit</span>
          )}
        </div>

        <PairedNumberSlider
          id="dim-height"
          label="Height"
          unit="cm"
          value={dimensions.height}
          min={2}
          max={6}
          step={0.1}
          disabled={editingLocked}
          onChange={(v) => setDimensions({ height: v })}
        />
        <PairedNumberSlider
          id="dim-width"
          label="Width"
          unit="cm"
          value={dimensions.width}
          min={1}
          max={3}
          step={0.1}
          disabled={editingLocked}
          onChange={(v) => setDimensions({ width: v })}
        />
        <PairedNumberSlider
          id="dim-thickness"
          label="Thickness"
          unit="cm"
          value={dimensions.thickness}
          min={0.3}
          max={1.0}
          step={0.05}
          disabled={editingLocked}
          onChange={(v) => setDimensions({ thickness: v })}
        />
        <PairedNumberSlider
          id="dim-gap"
          label="Clear gap"
          unit="cm"
          value={gap}
          min={0.5}
          max={6.0}
          step={0.1}
          disabled={editingLocked}
          onChange={(v) => setGap(v)}
        />
      </section>

      <hr style={{ border: 0, borderTop: '1px solid var(--hairline)', margin: 0 }} />

      {/* Collapsible Physics (collapsed by default) */}
      <section aria-label="Physics settings">
        <button
          type="button"
          onClick={() => setPhysicsOpen((o) => !o)}
          aria-expanded={physicsOpen}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12px',
            fontWeight: 600,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: 'var(--ink-muted)',
            padding: '2px 0',
          }}
        >
          <span>Physics</span>
          {physicsOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </button>

        {physicsOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
            <PairedNumberSlider
              id="phys-gravity"
              label="Gravity"
              unit="×"
              value={physics.gravityScale}
              min={0.2}
              max={2.0}
              step={0.1}
              disabled={editingLocked}
              onChange={(v) => setPhysics({ gravityScale: v })}
            />
            <PairedNumberSlider
              id="phys-friction"
              label="Friction"
              unit=""
              value={physics.friction}
              min={0}
              max={1.0}
              step={0.05}
              disabled={editingLocked}
              onChange={(v) => setPhysics({ friction: v })}
            />
          </div>
        )}
      </section>

      <hr style={{ border: 0, borderTop: '1px solid var(--hairline)', margin: 0 }} />

      {/* Live Canvas Stats + Confirmed Clear */}
      <div
        className="metrics"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: '8px',
          padding: '10px 12px',
          borderRadius: '12px',
          background: 'var(--field)',
          fontSize: '12px',
        }}
      >
        <div>
          <div style={{ color: 'var(--ink-muted)' }}>Pieces</div>
          <div style={{ fontWeight: 600, color: 'var(--ink-heading)' }}>
            {totalPieces}/{DOMINO_LIMIT}
          </div>
        </div>
        <div>
          <div style={{ color: 'var(--ink-muted)' }}>Paths</div>
          <div style={{ fontWeight: 600, color: 'var(--ink-heading)' }}>{paths.length}</div>
        </div>
        <div>
          <div style={{ color: 'var(--ink-muted)' }}>Length</div>
          <div style={{ fontWeight: 600, color: 'var(--ink-heading)' }}>
            {Math.round(totalLengthCm)} cm
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn-outline btn-outline-sm"
        onClick={onRequestClear}
        disabled={totalPieces === 0 || editingLocked}
        style={{ width: '100%', color: '#b91c1c', borderColor: 'rgba(185, 28, 28, 0.2)' }}
      >
        <Trash2 size={14} aria-hidden="true" />
        Clear canvas
      </button>
    </aside>
  );
}
