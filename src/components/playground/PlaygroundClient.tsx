'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ThreeEvent } from '@react-three/fiber';
import {
  Eraser,
  Grid3x3,
  Hand,
  Maximize2,
  Minus,
  MousePointer2,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Shapes,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { DominoPath, DominoTile, PaletteName, ShapeKind, ToolId } from '@/lib/domino-types';
import {
  DOMINO_LIMIT,
  buildPathFromStroke,
  buildShapeSourceCurves,
  filterStrokeJitter,
  findOverlappingTileIds,
  getPresetDefinition,
} from '@/lib/presets-bridge';
import { useDominoStore } from '@/store/useDominoStore';
import { sitePath } from '@/lib/paths';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { DominoLogoMark } from '@/components/SiteHeader';
import { LazyDominoSimCanvas, type PreviewTileSpec } from '@/components/three/LazyDominoCanvas';
import { StylePanel } from './StylePanel';
import { WatchDock } from './WatchDock';
import { ConfirmModal } from './ConfirmModal';

const TOOLS: Array<{ id: ToolId; label: string; key: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'select', label: 'Select', key: 'V', icon: MousePointer2 },
  { id: 'draw', label: 'Draw', key: 'P', icon: Pencil },
  { id: 'line', label: 'Line', key: 'L', icon: Minus },
  { id: 'shapes', label: 'Shapes', key: 'S', icon: Shapes },
  { id: 'eraser', label: 'Eraser', key: 'E', icon: Eraser },
  { id: 'push', label: 'Push', key: 'T', icon: Hand },
];

const SHAPE_OPTIONS: Array<{ id: ShapeKind; label: string }> = [
  { id: 'circle', label: 'Circle' },
  { id: 'spiral', label: 'Spiral' },
  { id: 'wave', label: 'Wave' },
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
  { id: 'infinity', label: 'Infinity' },
];

export function PlaygroundClient() {
  const searchParams = useSearchParams();
  const reducedMotion = useReducedMotion();

  const setActiveSimOwner = useDominoStore((s) => s.setActiveSimOwner);
  const name = useDominoStore((s) => s.name);
  const paths = useDominoStore((s) => s.paths);
  const palette = useDominoStore((s) => s.palette);
  const colorMode = useDominoStore((s) => s.colorMode);
  const customColor = useDominoStore((s) => s.customColor);
  const dimensions = useDominoStore((s) => s.dimensions);
  const gap = useDominoStore((s) => s.gap);
  const physics = useDominoStore((s) => s.physics);
  const past = useDominoStore((s) => s.past);
  const future = useDominoStore((s) => s.future);
  const tool = useDominoStore((s) => s.tool);
  const shapeKind = useDominoStore((s) => s.shapeKind);
  const selectedTileId = useDominoStore((s) => s.selectedTileId);
  const selectedPathId = useDominoStore((s) => s.selectedPathId);
  const showGrid = useDominoStore((s) => s.showGrid);
  const stylePanelOpen = useDominoStore((s) => s.stylePanelOpen);
  const playbackStatus = useDominoStore((s) => s.playbackStatus);
  const speed = useDominoStore((s) => s.speed);
  const cameraMode = useDominoStore((s) => s.cameraMode);
  const metrics = useDominoStore((s) => s.metrics);
  const muted = useDominoStore((s) => s.muted);
  const storageWarning = useDominoStore((s) => s.storageWarning);
  const playCommandId = useDominoStore((s) => s.playCommandId);
  const resetCommandId = useDominoStore((s) => s.resetCommandId);
  const manualPushTileId = useDominoStore((s) => s.manualPushTileId);
  const manualPushNonce = useDominoStore((s) => s.manualPushNonce);

  const hydrateWorkspace = useDominoStore((s) => s.hydrateWorkspace);
  const applyPreset = useDominoStore((s) => s.applyPreset);
  const clearWorkspace = useDominoStore((s) => s.clearWorkspace);
  const setName = useDominoStore((s) => s.setName);
  const setTool = useDominoStore((s) => s.setTool);
  const setShapeKind = useDominoStore((s) => s.setShapeKind);
  const selectTile = useDominoStore((s) => s.selectTile);
  const setShowGrid = useDominoStore((s) => s.setShowGrid);
  const setStylePanelOpen = useDominoStore((s) => s.setStylePanelOpen);
  const commitNewPaths = useDominoStore((s) => s.commitNewPaths);
  const eraseTile = useDominoStore((s) => s.eraseTile);
  const rotateSelectedTile = useDominoStore((s) => s.rotateSelectedTile);
  const moveSelectedPath = useDominoStore((s) => s.moveSelectedPath);
  const deleteSelection = useDominoStore((s) => s.deleteSelection);
  const undo = useDominoStore((s) => s.undo);
  const redo = useDominoStore((s) => s.redo);
  const restoreSaved = useDominoStore((s) => s.restoreSaved);
  const setPlaybackStatus = useDominoStore((s) => s.setPlaybackStatus);
  const setMetrics = useDominoStore((s) => s.setMetrics);
  const setSpeed = useDominoStore((s) => s.setSpeed);
  const setCameraMode = useDominoStore((s) => s.setCameraMode);
  const triggerPlay = useDominoStore((s) => s.triggerPlay);
  const triggerPause = useDominoStore((s) => s.triggerPause);
  const triggerReset = useDominoStore((s) => s.triggerReset);
  const triggerReplay = useDominoStore((s) => s.triggerReplay);
  const triggerManualPush = useDominoStore((s) => s.triggerManualPush);
  const toggleMuted = useDominoStore((s) => s.toggleMuted);

  const [shapesMenuOpen, setShapesMenuOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [pendingPreset, setPendingPreset] = useState<{ slug: string; palette?: PaletteName } | null>(null);
  const [paletteWaveNonce, setPaletteWaveNonce] = useState(0);
  const [cameraAction, setCameraAction] = useState<{ type: 'zoomIn' | 'zoomOut' | 'fit'; nonce: number } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [sceneReady, setSceneReady] = useState(false);

  // Drawing/line/shape gesture refs & preview state
  const activePointersRef = useRef<Set<number>>(new Set());
  const drawingActiveRef = useRef(false);
  const strokePointsRef = useRef<[number, number][]>([]);
  const shapeOriginRef = useRef<[number, number] | null>(null);
  const previewPathsRef = useRef<DominoPath[]>([]);
  const previewInvalidRef = useRef(false);
  const [previewTiles, setPreviewTiles] = useState<PreviewTileSpec[]>([]);
  const [previewWarning, setPreviewWarning] = useState<string | null>(null);

  // Keyboard placement cursor (cm) for accessible non-mouse creation
  const [kbCursor, setKbCursor] = useState<[number, number] | null>(null);

  const allExistingTiles = useMemo(() => paths.flatMap((p) => p.tiles), [paths]);
  const totalPieces = allExistingTiles.length;

  // Claim active simulation owner on Playground mount
  useEffect(() => {
    setActiveSimOwner('playground');
    return () => {
      setActiveSimOwner(null);
    };
  }, [setActiveSimOwner]);

  // Hydrate workspace once from query params + localStorage, then clean preset query so reload preserves edits
  const didHydrateRef = useRef(false);
  useEffect(() => {
    if (didHydrateRef.current) return;
    didHydrateRef.current = true;
    const presetParam = searchParams.get('preset');
    const paletteParam = searchParams.get('palette');
    const { needsConfirmPreset } = hydrateWorkspace({
      preset: presetParam,
      palette: paletteParam,
    });
    if (needsConfirmPreset) {
      setPendingPreset(needsConfirmPreset);
    }
    if ((presetParam || paletteParam) && !needsConfirmPreset && typeof window !== 'undefined') {
      // Remove query params after one-time import so reload restores saved workspace cleanly
      window.history.replaceState({}, '', sitePath('/playground/'));
    }
  }, [searchParams, hydrateWorkspace]);

  const showToast = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  // Build preview tiles and validate collisions & 250-piece quota before commit
  const updatePreviewFromCandidatePaths = useCallback(
    (candidates: DominoPath[]) => {
      previewPathsRef.current = candidates;
      const candTiles = candidates.flatMap((p) => p.tiles);
      if (candTiles.length === 0) {
        previewInvalidRef.current = false;
        setPreviewTiles([]);
        setPreviewWarning(null);
        return;
      }

      const overQuota = totalPieces + candTiles.length > DOMINO_LIMIT;
      const overlaps = findOverlappingTileIds(candTiles, allExistingTiles);
      const hasOverlap = overlaps.size > 0;
      previewInvalidRef.current = overQuota || hasOverlap;

      if (overQuota) {
        setPreviewWarning(`Exceeds ${DOMINO_LIMIT}-piece canvas limit (${totalPieces + candTiles.length}/${DOMINO_LIMIT})`);
      } else if (hasOverlap) {
        setPreviewWarning('Overlaps existing dominoes — adjust stroke before release');
      } else {
        setPreviewWarning(null);
      }

      setPreviewTiles(
        candTiles.map((t) => ({
          id: t.id,
          x: t.x,
          z: t.z,
          yaw: t.yaw,
          width: t.dimensions.width,
          height: t.dimensions.height,
          thickness: t.dimensions.thickness,
          color: t.color,
          invalid: overQuota || overlaps.has(t.id),
        }))
      );
    },
    [totalPieces, allExistingTiles]
  );

  const clearPreview = useCallback(() => {
    drawingActiveRef.current = false;
    strokePointsRef.current = [];
    shapeOriginRef.current = null;
    previewPathsRef.current = [];
    previewInvalidRef.current = false;
    setPreviewTiles([]);
    setPreviewWarning(null);
  }, []);

  // Pointer handlers on the studio floor for Draw, Line, and Shapes tools
  const handleFloorPointerDown = useCallback(
    (ptCm: [number, number], e: ThreeEvent<PointerEvent>) => {
      if (playbackStatus !== 'idle') return;
      activePointersRef.current.add(e.pointerId);
      // Multi-touch pinch/pan cancels any in-progress stroke so pinch never leaves accidental marks
      if (activePointersRef.current.size > 1) {
        clearPreview();
        return;
      }
      if (tool !== 'draw' && tool !== 'line' && tool !== 'shapes') return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      e.stopPropagation();
      drawingActiveRef.current = true;
      strokePointsRef.current = [ptCm];
      shapeOriginRef.current = ptCm;
      setShapesMenuOpen(false);
    },
    [playbackStatus, tool, clearPreview]
  );

  const handleFloorPointerMove = useCallback(
    (ptCm: [number, number], e: ThreeEvent<PointerEvent>) => {
      if (!drawingActiveRef.current || playbackStatus !== 'idle') return;
      if (activePointersRef.current.size > 1) {
        clearPreview();
        return;
      }
      e.stopPropagation();

      if (tool === 'draw') {
        const pts = strokePointsRef.current;
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(ptCm[0] - last[0], ptCm[1] - last[1]) >= 0.7) {
          pts.push(ptCm);
          const filtered = filterStrokeJitter(pts, 0.7);
          const candidate = buildPathFromStroke({
            id: `draw-${Date.now()}`,
            sourcePoints: filtered,
            loop: false,
            gap,
            dimensions,
            palette,
            colorMode,
            customColor,
            maxCount: DOMINO_LIMIT,
          });
          updatePreviewFromCandidatePaths(candidate ? [candidate] : []);
        }
      } else if (tool === 'line' && shapeOriginRef.current) {
        const start = shapeOriginRef.current;
        const dist = Math.hypot(ptCm[0] - start[0], ptCm[1] - start[1]);
        if (dist >= dimensions.thickness + gap) {
          const candidate = buildPathFromStroke({
            id: `line-${Date.now()}`,
            sourcePoints: [start, ptCm],
            loop: false,
            gap,
            dimensions,
            palette,
            colorMode,
            customColor,
            maxCount: DOMINO_LIMIT,
          });
          updatePreviewFromCandidatePaths(candidate ? [candidate] : []);
        } else {
          updatePreviewFromCandidatePaths([]);
        }
      } else if (tool === 'shapes' && shapeOriginRef.current) {
        const [cx, cz] = shapeOriginRef.current;
        const radius = Math.hypot(ptCm[0] - cx, ptCm[1] - cz);
        if (radius >= 6) {
          const curves = buildShapeSourceCurves(shapeKind, cx, cz, radius);
          const built: DominoPath[] = [];
          const stamp = Date.now();
          curves.forEach((curve, idx) => {
            const p = buildPathFromStroke({
              id: `shape-${shapeKind}-${stamp}-${idx}`,
              sourcePoints: curve.points,
              loop: curve.loop,
              gap,
              dimensions,
              palette,
              colorMode,
              customColor,
              maxCount: DOMINO_LIMIT,
            });
            if (p) built.push(p);
          });
          updatePreviewFromCandidatePaths(built);
        } else {
          updatePreviewFromCandidatePaths([]);
        }
      }
    },
    [
      playbackStatus,
      tool,
      shapeKind,
      gap,
      dimensions,
      palette,
      colorMode,
      customColor,
      clearPreview,
      updatePreviewFromCandidatePaths,
    ]
  );

  const handleFloorPointerUp = useCallback(
    (_ptCm: [number, number], e: ThreeEvent<PointerEvent>) => {
      activePointersRef.current.delete(e.pointerId);
      if (!drawingActiveRef.current) return;
      drawingActiveRef.current = false;

      const candidates = previewPathsRef.current;
      const isInvalid = previewInvalidRef.current;

      if (candidates.length === 0) {
        clearPreview();
        return;
      }

      if (isInvalid) {
        showToast(previewWarning ?? 'Stroke overlaps or exceeds the 250-piece limit.');
        clearPreview();
        return;
      }

      commitNewPaths(candidates);
      clearPreview();
    },
    [clearPreview, commitNewPaths, previewWarning, showToast]
  );

  // Cancel active strokes cleanly on pointercancel / window blur
  useEffect(() => {
    const onCancel = () => {
      activePointersRef.current.clear();
      if (drawingActiveRef.current) clearPreview();
    };
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onCancel);
    return () => {
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
    };
  }, [clearPreview]);

  // Tile click handler (Select, Eraser, Push)
  const handleTileClick = useCallback(
    (tile: DominoTile) => {
      if (tool === 'push' || playbackStatus === 'playing') {
        triggerManualPush(tile.id);
        return;
      }
      if (playbackStatus !== 'idle') return;
      if (tool === 'eraser') {
        eraseTile(tile.id);
        return;
      }
      if (tool === 'select') {
        selectTile(tile.id, tile.pathId);
      }
    },
    [tool, playbackStatus, triggerManualPush, eraseTile, selectTile]
  );

  // Move to overhead view smoothly when switching to drawing tools
  const handleSelectTool = useCallback(
    (next: ToolId) => {
      setTool(next);
      clearPreview();
      if (next === 'shapes') {
        setShapesMenuOpen((o) => !o);
      } else {
        setShapesMenuOpen(false);
      }
      if ((next === 'draw' || next === 'line' || next === 'shapes') && cameraMode === 'isometric') {
        setCameraMode('top');
      }
    },
    [setTool, clearPreview, cameraMode, setCameraMode]
  );

  // Global keyboard shortcuts (strictly ignored when focus is in an input/textarea/select)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTextField) return;

      const key = e.key.toLowerCase();

      if ((e.metaKey || e.ctrlKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if (e.key === 'Escape') {
        clearPreview();
        setShapesMenuOpen(false);
        selectTile(null, null);
        setKbCursor(null);
        return;
      }

      if (e.key === ' ' && playbackStatus !== 'resetting') {
        e.preventDefault();
        if (playbackStatus === 'playing') triggerPause();
        else triggerPlay();
        return;
      }

      if (key === 'v') handleSelectTool('select');
      else if (key === 'p') handleSelectTool('draw');
      else if (key === 'l') handleSelectTool('line');
      else if (key === 's') handleSelectTool('shapes');
      else if (key === 'e') handleSelectTool('eraser');
      else if (key === 't') handleSelectTool('push');
      else if ((e.key === 'Delete' || e.key === 'Backspace') && playbackStatus === 'idle') {
        if (selectedTileId || selectedPathId) {
          e.preventDefault();
          deleteSelection();
        }
      } else if (key === 'r' && selectedTileId && playbackStatus === 'idle') {
        e.preventDefault();
        rotateSelectedTile(Math.PI / 12);
      } else if (
        ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key) &&
        playbackStatus === 'idle'
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 4 : 1.5;
        const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
        const dz = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;

        if (selectedPathId) {
          moveSelectedPath(dx, dz, true);
        } else {
          // Keyboard placement mode: nudge cursor and confirm with Enter
          const base = kbCursor ?? [0, 0];
          const next: [number, number] = [base[0] + dx, base[1] + dz];
          setKbCursor(next);
          const curves = buildShapeSourceCurves(shapeKind, next[0], next[1], 14);
          const built = curves
            .map((c, idx) =>
              buildPathFromStroke({
                id: `kb-${Date.now()}-${idx}`,
                sourcePoints: c.points,
                loop: c.loop,
                gap,
                dimensions,
                palette,
                colorMode,
                customColor,
              })
            )
            .filter((p): p is DominoPath => p !== null);
          updatePreviewFromCandidatePaths(built);
        }
      } else if (e.key === 'Enter' && kbCursor && previewPathsRef.current.length > 0) {
        e.preventDefault();
        if (!previewInvalidRef.current) {
          commitNewPaths(previewPathsRef.current);
          showToast('Placed arrangement from keyboard.');
        } else {
          showToast(previewWarning ?? 'Cannot place: overlaps or exceeds limit.');
        }
        clearPreview();
        setKbCursor(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    undo,
    redo,
    clearPreview,
    selectTile,
    playbackStatus,
    triggerPause,
    triggerPlay,
    handleSelectTool,
    selectedTileId,
    selectedPathId,
    deleteSelection,
    rotateSelectedTile,
    moveSelectedPath,
    kbCursor,
    shapeKind,
    gap,
    dimensions,
    palette,
    colorMode,
    customColor,
    updatePreviewFromCandidatePaths,
    commitNewPaths,
    previewWarning,
    showToast,
  ]);

  const isDrawingTool =
    playbackStatus === 'idle' && (tool === 'draw' || tool === 'line' || tool === 'shapes');
  const isPlaying = playbackStatus === 'playing';
  const isResetting = playbackStatus === 'resetting';

  return (
    <div className="studio" style={{ background: 'var(--canvas)' }}>
      {/* Compact 64px Top Bar */}
      <header
        style={{
          height: '64px',
          padding: '0 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          background: 'rgba(245, 245, 245, 0.94)',
          borderBottom: '1px solid var(--hairline)',
          zIndex: 30,
          overflow: 'hidden',
        }}
      >
        {/* Left: Logo + Editable project name */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 auto' }}>
          <Link
            href="/"
            aria-label="Back to DominoLab Home"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}
          >
            <DominoLogoMark />
          </Link>

          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Arrangement name"
            data-testid="project-name-input"
            style={{
              width: '100%',
              maxWidth: '210px',
              minWidth: '72px',
              height: '36px',
              padding: '0 8px',
              borderRadius: '10px',
              border: '1px solid transparent',
              background: 'transparent',
              fontFamily: 'var(--display)',
              fontWeight: 500,
              fontSize: 'clamp(16px, 2.2vw, 19px)',
              color: 'var(--ink-heading)',
              letterSpacing: '-0.3px',
              textOverflow: 'ellipsis',
            }}
            onFocus={(e) => {
              e.currentTarget.style.background = '#ffffff';
              e.currentTarget.style.borderColor = 'var(--hairline)';
            }}
            onBlur={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.borderColor = 'transparent';
            }}
          />
        </div>

        {/* Center/Right: Undo, Redo, Restore, Gallery, Sound, Play (shared playback state) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <button
            type="button"
            className="btn-icon"
            style={{ width: '36px', height: '36px', minWidth: '36px', minHeight: '36px' }}
            onClick={undo}
            disabled={past.length === 0 || playbackStatus !== 'idle'}
            aria-label="Undo last edit"
            title="Undo (⌘Z)"
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ width: '36px', height: '36px', minWidth: '36px', minHeight: '36px' }}
            onClick={redo}
            disabled={future.length === 0 || playbackStatus !== 'idle'}
            aria-label="Redo edit"
            title="Redo (⇧⌘Z)"
          >
            <Redo2 size={16} />
          </button>
          <button
            type="button"
            className="btn-icon desktop-only"
            style={{ width: '36px', height: '36px', minWidth: '36px', minHeight: '36px' }}
            onClick={restoreSaved}
            disabled={playbackStatus !== 'idle'}
            aria-label="Restore starting arrangement"
            title="Restore preset"
          >
            <RotateCcw size={16} />
          </button>

          <div
            className="desktop-only"
            style={{ width: '1px', height: '22px', background: 'var(--hairline)', margin: '0 4px' }}
          />

          <Link href="/gallery/" className="btn-soft desktop-only">
            Gallery
          </Link>

          <button
            type="button"
            className="btn-icon desktop-only"
            style={{ width: '36px', height: '36px', minWidth: '36px', minHeight: '36px' }}
            onClick={toggleMuted}
            aria-label={muted ? 'Enable sound' : 'Mute sound'}
            aria-pressed={!muted}
            title={muted ? 'Sound off' : 'Sound on'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          {/* Toggle Style Panel */}
          <button
            type="button"
            className="btn-icon"
            style={{ width: '36px', height: '36px', minWidth: '36px', minHeight: '36px' }}
            onClick={() => {
              if (window.innerWidth < 768) {
                setMobileSheetOpen((o) => !o);
              } else {
                setStylePanelOpen(!stylePanelOpen);
              }
            }}
            aria-label="Toggle style inspector"
            aria-expanded={stylePanelOpen || mobileSheetOpen}
            title="Style & Dimensions"
          >
            <SlidersHorizontal size={16} />
          </button>

          {/* Shared primary Play/Pause CTA */}
          <button
            type="button"
            className="cta cta-sm"
            style={{ minHeight: '36px', padding: '0 14px' }}
            onClick={isPlaying ? triggerPause : triggerPlay}
            disabled={totalPieces === 0 || isResetting}
            data-testid="topbar-play-btn"
          >
            {isPlaying ? (
              <>
                <Pause size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                <span className="desktop-only">Pause</span>
              </>
            ) : (
              <>
                <Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                <span>{playbackStatus === 'paused' ? 'Resume' : 'Play'}</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Full-bleed Studio Viewport */}
      <main className="viewport" style={{ background: 'var(--canvas)' }}>
        <LazyDominoSimCanvas
          paths={paths}
          status={playbackStatus}
          speed={speed}
          cameraMode={cameraMode}
          physics={physics}
          reducedMotion={reducedMotion}
          showGrid={showGrid}
          cameraPreset="studio"
          interactiveCamera
          orbitEnabled={!isDrawingTool}
          selectedTileId={selectedTileId}
          selectedPathId={selectedPathId}
          previewTiles={previewTiles}
          colorWaveTrigger={paletteWaveNonce}
          playCommandId={playCommandId}
          resetCommandId={resetCommandId}
          manualPushTileId={manualPushTileId}
          manualPushNonce={manualPushNonce}
          cameraAction={cameraAction}
          onStatusChange={setPlaybackStatus}
          onMetrics={setMetrics}
          onTileClick={handleTileClick}
          onFloorPointerDown={handleFloorPointerDown}
          onFloorPointerMove={handleFloorPointerMove}
          onFloorPointerUp={handleFloorPointerUp}
          onSceneReady={() => setSceneReady(true)}
        />

        {/* Subtle loading veil until first 3D frame renders */}
        {!sceneReady && (
          <div
            aria-live="polite"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              background: 'var(--canvas)',
              pointerEvents: 'none',
              fontSize: '14px',
              color: 'var(--ink-muted)',
            }}
          >
            Preparing 3D studio…
          </div>
        )}

        {/* Desktop 56px Floating Left Tool Rail */}
        <div
          role="toolbar"
          aria-label="Creation tools"
          className="pg-desktop-rail"
          style={{
            position: 'absolute',
            left: '16px',
            top: '50%',
            transform: 'translateY(-50%)',
            width: '56px',
            padding: '8px',
            borderRadius: '28px',
            background: 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            boxShadow: 'var(--shadow-level-5)',
            border: '1px solid rgba(21, 21, 21, 0.06)',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
            zIndex: 20,
          }}
        >
          {TOOLS.map((t) => {
            const Icon = t.icon;
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-label={`${t.label} (${t.key})`}
                aria-pressed={active}
                title={`${t.label} (${t.key})`}
                onClick={() => handleSelectTool(t.id)}
                data-testid={`tool-${t.id}`}
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '9999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: active ? '#151515' : 'transparent',
                  color: active ? '#ffffff' : 'var(--ink-body)',
                  transition: 'background-color 150ms ease, color 150ms ease',
                }}
              >
                <Icon size={18} />
              </button>
            );
          })}
        </div>

        {/* Shapes Popover (desktop left or mobile above strip) */}
        {shapesMenuOpen && tool === 'shapes' && (
          <div
            role="menu"
            aria-label="Choose shape to place"
            className="pg-shapes-popover"
            style={{
              position: 'absolute',
              padding: '10px',
              borderRadius: '16px',
              background: 'rgba(255, 255, 255, 0.96)',
              boxShadow: 'var(--shadow-level-5)',
              border: '1px solid rgba(21, 21, 21, 0.08)',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(84px, 1fr))',
              gap: '6px',
              zIndex: 25,
            }}
          >
            {SHAPE_OPTIONS.map((sh) => (
              <button
                key={sh.id}
                type="button"
                role="menuitemradio"
                aria-checked={shapeKind === sh.id}
                onClick={() => {
                  setShapeKind(sh.id);
                  setShapesMenuOpen(false);
                }}
                style={{
                  padding: '8px 10px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 600,
                  background: shapeKind === sh.id ? '#151515' : 'var(--field)',
                  color: shapeKind === sh.id ? '#ffffff' : 'var(--ink-body)',
                }}
              >
                {sh.label}
              </button>
            ))}
          </div>
        )}

        {/* Explicit Viewport Utilities (Zoom, Fit, Grid) — top-left above rail */}
        <div
          aria-label="Viewport controls"
          style={{
            position: 'absolute',
            left: '16px',
            top: '16px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px',
            borderRadius: '9999px',
            background: 'rgba(255, 255, 255, 0.92)',
            boxShadow: 'var(--shadow-level-2)',
            border: '1px solid rgba(21, 21, 21, 0.06)',
            zIndex: 18,
          }}
        >
          <button
            type="button"
            className="btn-icon"
            style={{ width: '34px', height: '34px', minWidth: '34px', minHeight: '34px' }}
            aria-label="Zoom in"
            title="Zoom in"
            onClick={() => setCameraAction({ type: 'zoomIn', nonce: Date.now() })}
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ width: '34px', height: '34px', minWidth: '34px', minHeight: '34px' }}
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => setCameraAction({ type: 'zoomOut', nonce: Date.now() })}
          >
            <ZoomOut size={15} />
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ width: '34px', height: '34px', minWidth: '34px', minHeight: '34px' }}
            aria-label="Fit arrangement to screen"
            title="Fit view"
            onClick={() => setCameraAction({ type: 'fit', nonce: Date.now() })}
          >
            <Maximize2 size={15} />
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{
              width: '34px',
              height: '34px',
              minWidth: '34px',
              minHeight: '34px',
              background: showGrid ? 'var(--chip-fill)' : 'transparent',
            }}
            aria-label={showGrid ? 'Hide floor grid' : 'Show floor grid'}
            aria-pressed={showGrid}
            title="Toggle grid"
            onClick={() => setShowGrid(!showGrid)}
          >
            <Grid3x3 size={15} />
          </button>
        </div>

        {/* Selected tile/path quick bar */}
        {selectedTileId && playbackStatus === 'idle' && (
          <div
            role="region"
            aria-label="Selected domino actions"
            style={{
              position: 'absolute',
              left: '50%',
              top: '16px',
              transform: 'translateX(-50%)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 10px',
              borderRadius: '9999px',
              background: 'rgba(255, 255, 255, 0.96)',
              boxShadow: 'var(--shadow-level-5)',
              fontSize: '13px',
              zIndex: 22,
            }}
          >
            <span style={{ color: 'var(--ink-muted)', padding: '0 6px' }}>Selected</span>
            <button
              type="button"
              className="btn-soft"
              style={{ minHeight: '30px', padding: '0 10px', fontSize: '12px' }}
              onClick={() => rotateSelectedTile(-Math.PI / 12)}
              aria-label="Rotate domino counter-clockwise"
            >
              <RotateCcw size={13} /> -15°
            </button>
            <button
              type="button"
              className="btn-soft"
              style={{ minHeight: '30px', padding: '0 10px', fontSize: '12px' }}
              onClick={() => rotateSelectedTile(Math.PI / 12)}
              aria-label="Rotate domino clockwise"
            >
              <RotateCw size={13} /> +15°
            </button>
            <button
              type="button"
              className="btn-soft"
              style={{ minHeight: '30px', padding: '0 10px', fontSize: '12px', color: '#b91c1c' }}
              onClick={deleteSelection}
              aria-label="Delete selected domino"
            >
              <Trash2 size={13} /> Delete
            </button>
          </div>
        )}

        {/* Warning / Status toast */}
        {(previewWarning || statusNotice || storageWarning) && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'absolute',
              left: '50%',
              top: selectedTileId ? '66px' : '16px',
              transform: 'translateX(-50%)',
              padding: '8px 16px',
              borderRadius: '9999px',
              background: previewWarning ? '#fef2f2' : '#151515',
              color: previewWarning ? '#b91c1c' : '#ffffff',
              border: previewWarning ? '1px solid rgba(185,28,28,0.22)' : 'none',
              fontSize: '13px',
              fontWeight: 500,
              boxShadow: 'var(--shadow-level-5)',
              zIndex: 26,
              maxWidth: 'calc(100vw - 40px)',
              textAlign: 'center',
            }}
          >
            {previewWarning ??
              statusNotice ??
              'Local storage unavailable — continuing in memory.'}
          </div>
        )}

        {/* Completion Result Banner */}
        {playbackStatus === 'finished' && (
          <div
            role="status"
            aria-live="polite"
            data-testid="playground-result-banner"
            style={{
              position: 'absolute',
              left: '50%',
              top: '20px',
              transform: 'translateX(-50%)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
              padding: '12px 18px',
              borderRadius: '20px',
              background: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(14px)',
              boxShadow: 'var(--shadow-level-5)',
              border: '1px solid rgba(21, 21, 21, 0.08)',
              zIndex: 25,
              maxWidth: 'calc(100vw - 32px)',
            }}
          >
            <div className="metrics" style={{ fontSize: '14px', color: 'var(--ink-heading)' }}>
              <strong>
                {metrics.fallen}/{metrics.total}
              </strong>{' '}
              fallen ({metrics.percent}%) in <strong>{metrics.elapsedSec.toFixed(2)}s</strong>
            </div>
            <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap' }}>
              <button type="button" className="cta cta-sm" onClick={triggerReplay}>
                Replay
              </button>
              <button
                type="button"
                className="btn-outline btn-outline-sm"
                onClick={triggerReset}
              >
                Edit
              </button>
              {speed >= 1 && (
                <button
                  type="button"
                  className="btn-soft"
                  style={{ minHeight: '38px' }}
                  onClick={() => {
                    setSpeed(0.5);
                    triggerReplay();
                  }}
                >
                  Try slow motion
                </button>
              )}
            </div>
          </div>
        )}

        {/* Desktop 280px Collapsible Right Style Panel */}
        {stylePanelOpen && (
          <div
            className="pg-desktop-panel"
            style={{
              position: 'absolute',
              right: '16px',
              top: '16px',
              zIndex: 20,
            }}
          >
            <StylePanel
              onRequestClear={() => setClearModalOpen(true)}
              onPaletteWave={() => setPaletteWaveNonce((n) => n + 1)}
            />
          </div>
        )}

        {/* Floating 56px Bottom Watch Dock */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 'max(14px, env(safe-area-inset-bottom))',
            transform: 'translateX(-50%)',
            zIndex: 20,
          }}
          className="playground-dock-wrap"
        >
          <WatchDock />
        </div>

        {/* Mobile Phone Bottom Tool Strip (44px touch targets + safe-area) */}
        <div
          role="toolbar"
          aria-label="Mobile creation tools"
          className="pg-mobile-strip"
          style={{
            position: 'absolute',
            left: '12px',
            right: '12px',
            bottom: 'calc(max(14px, env(safe-area-inset-bottom)) + 64px)',
            padding: '4px 6px',
            borderRadius: '18px',
            background: 'rgba(255, 255, 255, 0.95)',
            boxShadow: 'var(--shadow-level-5)',
            border: '1px solid rgba(21, 21, 21, 0.08)',
            alignItems: 'center',
            justifyContent: 'space-around',
            zIndex: 21,
          }}
        >
          {TOOLS.map((t) => {
            const Icon = t.icon;
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-label={t.label}
                aria-pressed={active}
                onClick={() => handleSelectTool(t.id)}
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: active ? '#151515' : 'transparent',
                  color: active ? '#ffffff' : 'var(--ink-body)',
                }}
              >
                <Icon size={18} />
              </button>
            );
          })}
          <button
            type="button"
            aria-label="Open style sheet"
            onClick={() => setMobileSheetOpen(true)}
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--ink-body)',
            }}
          >
            <Plus size={18} />
          </button>
        </div>

        {/* Mobile Collapsible Properties Sheet */}
        {mobileSheetOpen && (
          <div
            className="pg-mobile-sheet-backdrop"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 60,
              background: 'rgba(21,21,21,0.28)',
              alignItems: 'flex-end',
            }}
            onClick={() => setMobileSheetOpen(false)}
          >
            <div style={{ width: '100%' }} onClick={(e) => e.stopPropagation()}>
              <StylePanel
                isMobileSheet
                onCloseMobile={() => setMobileSheetOpen(false)}
                onRequestClear={() => {
                  setMobileSheetOpen(false);
                  setClearModalOpen(true);
                }}
                onPaletteWave={() => setPaletteWaveNonce((n) => n + 1)}
              />
            </div>
          </div>
        )}
      </main>

      {/* Confirmation Modals */}
      <ConfirmModal
        open={clearModalOpen}
        title="Clear this canvas?"
        description="This removes every domino from your current workspace. You can still bring them back with Undo."
        confirmLabel="Clear canvas"
        danger
        onConfirm={() => {
          clearWorkspace();
          setClearModalOpen(false);
        }}
        onCancel={() => setClearModalOpen(false)}
      />

      <ConfirmModal
        open={pendingPreset !== null}
        title="Replace your current arrangement?"
        description={`You have unsaved edits in "${name}". Loading "${
          pendingPreset ? getPresetDefinition(pendingPreset.slug)?.name ?? pendingPreset.slug : ''
        }" will replace the workspace.`}
        confirmLabel="Load preset"
        onConfirm={() => {
          if (pendingPreset) {
            applyPreset(pendingPreset.slug, pendingPreset.palette);
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', sitePath('/playground/'));
            }
          }
          setPendingPreset(null);
        }}
        onCancel={() => {
          setPendingPreset(null);
          if (typeof window !== 'undefined') {
            window.history.replaceState({}, '', sitePath('/playground/'));
          }
        }}
      />
    </div>
  );
}
