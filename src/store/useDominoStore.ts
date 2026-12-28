'use client';

import { create } from 'zustand';
import type {
  CameraMode,
  ColorMode,
  DominoDimensions,
  DominoPath,
  DominoTile,
  PaletteName,
  PhysicsSettings,
  PlaybackMetrics,
  PlaybackSpeed,
  PlaybackStatus,
  ShapeKind,
  ToolId,
  WorkspaceSnapshot,
} from '@/lib/domino-types';
import {
  DEFAULT_DIMENSIONS,
  DEFAULT_GAP_CM,
  DOMINO_LIMIT,
  eraseTileFromPaths,
  generatePresetPaths,
  generateStarterCurvePaths,
  getPresetDefinition,
  isValidPaletteName,
  isValidPresetSlug,
  recolorPaths,
  resamplePath,
} from '@/lib/presets-bridge';
import { PHYSICS_CONFIG } from '@/lib/physics-config';
import {
  clearSavedWorkspace,
  loadSavedWorkspace,
  saveWorkspaceSnapshot,
} from '@/lib/storage';
import { dominoAudio } from '@/lib/audio';

const MAX_HISTORY = 40;

interface HistoryEntry {
  paths: DominoPath[];
  palette: PaletteName;
  colorMode: ColorMode;
  customColor: string;
  dimensions: DominoDimensions;
  gap: number;
}

export type ActiveSimOwner = 'hero' | 'spacing' | 'playground' | null;

interface DominoStoreState {
  // Single active WebGL/Rapier simulation owner
  activeSimOwner: ActiveSimOwner;
  setActiveSimOwner: (owner: ActiveSimOwner) => void;

  // Global sound state (muted by default)
  muted: boolean;
  setMuted: (muted: boolean) => void;
  toggleMuted: () => void;

  // Reduced motion preference
  reducedMotion: boolean;
  setReducedMotion: (val: boolean) => void;

  // Workspace state (pristine edit state)
  hydrated: boolean;
  name: string;
  presetSlug: string | null;
  paths: DominoPath[];
  palette: PaletteName;
  colorMode: ColorMode;
  customColor: string;
  dimensions: DominoDimensions;
  gap: number;
  physics: PhysicsSettings;
  isModified: boolean;
  storageWarning: boolean;

  // Undo/Redo stacks
  past: HistoryEntry[];
  future: HistoryEntry[];

  // Editor interaction state
  tool: ToolId;
  shapeKind: ShapeKind;
  selectedPathId: string | null;
  selectedTileId: string | null;
  showGrid: boolean;
  stylePanelOpen: boolean;

  // Playback state (shared by TopBar & WatchDock)
  playbackStatus: PlaybackStatus;
  speed: PlaybackSpeed;
  cameraMode: CameraMode;
  metrics: PlaybackMetrics;
  playCommandId: number;
  resetCommandId: number;
  manualPushTileId: string | null;
  manualPushNonce: number;

  // Actions
  hydrateWorkspace: (query?: { preset?: string | null; palette?: string | null }) => {
    needsConfirmPreset: { slug: string; palette?: PaletteName } | null;
  };
  applyPreset: (slug: string, palette?: PaletteName) => void;
  resetToFreshStarter: () => void;
  clearWorkspace: () => void;
  setName: (name: string) => void;

  setTool: (tool: ToolId) => void;
  setShapeKind: (kind: ShapeKind) => void;
  selectTile: (tileId: string | null, pathId: string | null) => void;
  setShowGrid: (show: boolean) => void;
  setStylePanelOpen: (open: boolean) => void;

  commitNewPaths: (newPaths: DominoPath[]) => void;
  eraseTile: (tileId: string) => void;
  rotateSelectedTile: (deltaRad: number) => void;
  moveSelectedPath: (dxCm: number, dzCm: number, recordHistory?: boolean) => void;
  deleteSelection: () => void;

  setPalette: (palette: PaletteName) => void;
  setColorMode: (mode: ColorMode) => void;
  setCustomColor: (hex: string) => void;
  setDimensions: (partial: Partial<DominoDimensions>) => void;
  setGap: (gap: number) => void;
  setPhysics: (partial: Partial<PhysicsSettings>) => void;

  undo: () => void;
  redo: () => void;
  restoreSaved: () => void;

  // Playback actions
  setPlaybackStatus: (status: PlaybackStatus) => void;
  setSpeed: (speed: PlaybackSpeed) => void;
  setCameraMode: (mode: CameraMode) => void;
  setMetrics: (metrics: PlaybackMetrics) => void;
  triggerPlay: () => void;
  triggerPause: () => void;
  triggerReset: () => void;
  triggerReplay: () => void;
  triggerManualPush: (tileId: string) => void;
}

function snapshotHistory(state: DominoStoreState): HistoryEntry {
  return {
    paths: state.paths,
    palette: state.palette,
    colorMode: state.colorMode,
    customColor: state.customColor,
    dimensions: { ...state.dimensions },
    gap: state.gap,
  };
}

function buildPersistableSnapshot(state: DominoStoreState): WorkspaceSnapshot {
  return {
    version: 1,
    name: state.name,
    presetSlug: state.presetSlug,
    paths: state.paths,
    palette: state.palette,
    colorMode: state.colorMode,
    customColor: state.customColor,
    dimensions: state.dimensions,
    gap: state.gap,
    physics: state.physics,
    isModified: state.isModified,
  };
}

function countTiles(paths: DominoPath[]): number {
  return paths.reduce((sum, p) => sum + p.tiles.length, 0);
}

function initialMetrics(paths: DominoPath[]): PlaybackMetrics {
  const total = countTiles(paths);
  return {
    fallen: 0,
    total,
    elapsedSec: 0,
    percent: 0,
    startsCount: paths.length,
    firstStallIndex: null,
  };
}

const initialPaths = generateStarterCurvePaths('Rainbow');

export const useDominoStore = create<DominoStoreState>((set, get) => {
  const persist = () => {
    const s = get();
    // Never persist transient physics poses; paths in store are always pristine edit poses
    const ok = saveWorkspaceSnapshot(buildPersistableSnapshot(s));
    if (!ok && !s.storageWarning) {
      set({ storageWarning: true });
    }
  };

  return {
    activeSimOwner: null,
    setActiveSimOwner: (owner) => set({ activeSimOwner: owner }),

    muted: true,
    setMuted: (muted) => {
      dominoAudio.setMuted(muted);
      set({ muted });
    },
    toggleMuted: () => {
      const next = dominoAudio.toggleMute();
      set({ muted: next });
    },

    reducedMotion: false,
    setReducedMotion: (val) => set({ reducedMotion: val }),

    hydrated: false,
    name: 'Gentle Curve',
    presetSlug: null,
    paths: initialPaths,
    palette: 'Rainbow',
    colorMode: 'gradient',
    customColor: '#299df1',
    dimensions: { ...DEFAULT_DIMENSIONS },
    gap: 1.5,
    physics: {
      gravityScale: 1.0,
      friction: PHYSICS_CONFIG.defaultFriction,
    },
    isModified: false,
    storageWarning: false,

    past: [],
    future: [],

    tool: 'draw',
    shapeKind: 'circle',
    selectedPathId: null,
    selectedTileId: null,
    showGrid: true,
    stylePanelOpen: true,

    playbackStatus: 'idle',
    speed: 1,
    cameraMode: 'isometric',
    metrics: initialMetrics(initialPaths),
    playCommandId: 0,
    resetCommandId: 0,
    manualPushTileId: null,
    manualPushNonce: 0,

    hydrateWorkspace: (query) => {
      const saved = loadSavedWorkspace();
      const validPreset = isValidPresetSlug(query?.preset) ? query?.preset : null;
      const validPalette = isValidPaletteName(query?.palette) ? query?.palette : undefined;

      // Case 1: Saved workspace exists and user requested a preset via URL
      if (saved && validPreset) {
        // Load the saved workspace first so the user sees their scene,
        // and if it was modified & differs from the requested preset, ask confirmation!
        set({
          hydrated: true,
          name: saved.name,
          presetSlug: saved.presetSlug,
          paths: saved.paths,
          palette: saved.palette,
          colorMode: saved.colorMode,
          customColor: saved.customColor,
          dimensions: saved.dimensions,
          gap: saved.gap,
          physics: saved.physics,
          isModified: saved.isModified,
          metrics: initialMetrics(saved.paths),
          playbackStatus: 'idle',
          past: [],
          future: [],
        });

        if (saved.isModified && saved.presetSlug !== validPreset) {
          return { needsConfirmPreset: { slug: validPreset, palette: validPalette } };
        }
        // If not modified (or same preset with different palette requested), apply smoothly
        if (saved.presetSlug !== validPreset || (validPalette && saved.palette !== validPalette)) {
          get().applyPreset(validPreset, validPalette);
        }
        return { needsConfirmPreset: null };
      }

      // Case 2: No saved workspace, preset requested via URL
      if (validPreset) {
        set({ hydrated: true });
        get().applyPreset(validPreset, validPalette);
        return { needsConfirmPreset: null };
      }

      // Case 3: Saved workspace exists, no preset query (or palette-only handoff)
      if (saved) {
        let nextPaths = saved.paths;
        let nextPalette = saved.palette;
        if (validPalette && validPalette !== saved.palette) {
          nextPalette = validPalette;
          nextPaths = recolorPaths(saved.paths, validPalette, 'gradient', saved.customColor);
        }
        set({
          hydrated: true,
          name: saved.name,
          presetSlug: saved.presetSlug,
          paths: nextPaths,
          palette: nextPalette,
          colorMode: validPalette ? 'gradient' : saved.colorMode,
          customColor: saved.customColor,
          dimensions: saved.dimensions,
          gap: saved.gap,
          physics: saved.physics,
          isModified: saved.isModified,
          metrics: initialMetrics(nextPaths),
          playbackStatus: 'idle',
          past: [],
          future: [],
        });
        if (validPalette) persist();
        return { needsConfirmPreset: null };
      }

      // Case 4: Fresh workspace -> 40-piece gentle curve (with optional palette handoff)
      const pal = validPalette ?? 'Rainbow';
      const starter = generateStarterCurvePaths(pal);
      set({
        hydrated: true,
        name: 'Gentle Curve',
        presetSlug: null,
        paths: starter,
        palette: pal,
        colorMode: 'gradient',
        customColor: '#299df1',
        dimensions: { ...DEFAULT_DIMENSIONS },
        gap: 1.5,
        physics: {
          gravityScale: 1.0,
          friction: PHYSICS_CONFIG.defaultFriction,
        },
        isModified: false,
        metrics: initialMetrics(starter),
        playbackStatus: 'idle',
        past: [],
        future: [],
      });
      persist();
      return { needsConfirmPreset: null };
    },

    applyPreset: (slug, overridePalette) => {
      const def = getPresetDefinition(slug);
      if (!def) return;
      const palette = overridePalette && isValidPaletteName(overridePalette) ? overridePalette : def.palette;
      const paths = generatePresetPaths(def.slug, palette);
      set({
        name: def.name,
        presetSlug: def.slug,
        paths,
        palette,
        colorMode: 'gradient',
        dimensions: { ...DEFAULT_DIMENSIONS },
        gap: paths[0]?.gap ?? DEFAULT_GAP_CM,
        isModified: false,
        selectedPathId: null,
        selectedTileId: null,
        playbackStatus: 'idle',
        metrics: initialMetrics(paths),
        past: [],
        future: [],
      });
      persist();
    },

    resetToFreshStarter: () => {
      clearSavedWorkspace();
      const starter = generateStarterCurvePaths('Rainbow');
      set({
        name: 'Gentle Curve',
        presetSlug: null,
        paths: starter,
        palette: 'Rainbow',
        colorMode: 'gradient',
        customColor: '#299df1',
        dimensions: { ...DEFAULT_DIMENSIONS },
        gap: 1.5,
        physics: { gravityScale: 1.0, friction: PHYSICS_CONFIG.defaultFriction },
        isModified: false,
        selectedPathId: null,
        selectedTileId: null,
        playbackStatus: 'idle',
        metrics: initialMetrics(starter),
        past: [],
        future: [],
      });
      persist();
    },

    clearWorkspace: () => {
      const s = get();
      if (s.paths.length === 0) return;
      const past = [...s.past.slice(-(MAX_HISTORY - 1)), snapshotHistory(s)];
      set({
        paths: [],
        isModified: true,
        selectedPathId: null,
        selectedTileId: null,
        playbackStatus: 'idle',
        metrics: initialMetrics([]),
        past,
        future: [],
      });
      persist();
    },

    setName: (name) => {
      set({ name: name.slice(0, 64), isModified: true });
      persist();
    },

    setTool: (tool) => set({ tool }),
    setShapeKind: (shapeKind) => set({ shapeKind }),
    selectTile: (tileId, pathId) => set({ selectedTileId: tileId, selectedPathId: pathId }),
    setShowGrid: (showGrid) => set({ showGrid }),
    setStylePanelOpen: (stylePanelOpen) => set({ stylePanelOpen }),

    commitNewPaths: (newPaths) => {
      if (newPaths.length === 0) return;
      const s = get();
      const currentTotal = countTiles(s.paths);
      const addedTotal = countTiles(newPaths);
      if (currentTotal + addedTotal > DOMINO_LIMIT) return;

      const past = [...s.past.slice(-(MAX_HISTORY - 1)), snapshotHistory(s)];
      const combined = recolorPaths(
        [...s.paths, ...newPaths],
        s.palette,
        s.colorMode,
        s.customColor
      );
      set({
        paths: combined,
        isModified: true,
        playbackStatus: 'idle',
        metrics: initialMetrics(combined),
        past,
        future: [],
      });
      persist();
    },

    eraseTile: (tileId) => {
      const s = get();
      const nextPaths = eraseTileFromPaths(s.paths, tileId);
      if (countTiles(nextPaths) === countTiles(s.paths)) return;
      const past = [...s.past.slice(-(MAX_HISTORY - 1)), snapshotHistory(s)];
      set({
        paths: nextPaths,
        isModified: true,
        selectedTileId: s.selectedTileId === tileId ? null : s.selectedTileId,
        playbackStatus: 'idle',
        metrics: initialMetrics(nextPaths),
        past,
        future: [],
      });
      persist();
    },

    rotateSelectedTile: (deltaRad) => {
      const s = get();
      if (!s.selectedTileId) return;
      const past = [...s.past.slice(-(MAX_HISTORY - 1)), snapshotHistory(s)];
      const nextPaths = s.paths.map((p) => ({
        ...p,
        tiles: p.tiles.map((t) =>
          t.id === s.selectedTileId ? { ...t, yaw: t.yaw + deltaRad } : t
        ),
      }));
      set({
        paths: nextPaths,
        isModified: true,
        playbackStatus: 'idle',
        past,
        future: [],
      });
      persist();
    },

    moveSelectedPath: (dxCm, dzCm, recordHistory = true) => {
      const s = get();
      if (!s.selectedPathId) return;
      const past = recordHistory
        ? [...s.past.slice(-(MAX_HISTORY - 1)), snapshotHistory(s)]
        : s.past;
      const nextPaths = s.paths.map((p) => {
        if (p.id !== s.selectedPathId) return p;
        return {
          ...p,
          sourcePoints: p.sourcePoints.map(([x, z]): [number, number] => [x + dxCm, z + dzCm]),
          tiles: p.tiles.map((t) => ({ ...t, x: t.x + dxCm, z: t.z + dzCm })),
        };
      });
      set({
        paths: nextPaths,
        isModified: true,
        playbackStatus: 'idle',
        past,
        future: recordHistory ? [] : s.future,
      });
      persist();
    },

    deleteSelection: () => {
      const s = get();
      if (s.selectedTileId) {
        get().eraseTile(s.selectedTileId);
        set({ selectedTileId: null });
        return;
      }
      if (s.selectedPathId) {
        const nextPaths = s.paths.filter((p) => p.id !== s.selectedPathId);
        const past = [...s.past.slice(-(MAX_HISTORY - 1)), snapshotHistory(s)];
        set({
          paths: nextPaths,
          selectedPathId: null,
          isModified: true,
          playbackStatus: 'idle',
          metrics: initialMetrics(nextPaths),
          past,
          future: [],
        });
        persist();
      }
    },

    setPalette: (palette) => {
      const s = get();
      const past = [...s.past.slice(-(MAX_HISTORY - 1)), snapshotHistory(s)];
      const nextMode = s.colorMode === 'custom' ? 'gradient' : s.colorMode;
      const nextPaths = recolorPaths(s.paths, palette, nextMode, s.customColor);
      set({
        palette,
        colorMode: nextMode,
        paths: nextPaths,
        isModified: true,
        past,
        future: [],
      });
      persist();
    },

    setColorMode: (colorMode) => {
      const s = get();
      const past = [...s.past.slice(-(MAX_HISTORY - 1)), snapshotHistory(s)];
      const nextPaths = recolorPaths(s.paths, s.palette, colorMode, s.customColor);
      set({
        colorMode,
        paths: nextPaths,
        isModified: true,
        past,
        future: [],
      });
      persist();
    },

    setCustomColor: (customColor) => {
      if (!/^#[0-9a-fA-F]{6}$/.test(customColor)) return;
      const s = get();
      const nextPaths = recolorPaths(s.paths, s.palette, 'custom', customColor);
      set({
        customColor: customColor.toLowerCase(),
        colorMode: 'custom',
        paths: nextPaths,
        isModified: true,
      });
      persist();
    },

    setDimensions: (partial) => {
      const s = get();
      const nextDims: DominoDimensions = {
        width: Math.max(1, Math.min(3, partial.width ?? s.dimensions.width)),
        height: Math.max(2, Math.min(6, partial.height ?? s.dimensions.height)),
        thickness: Math.max(0.3, Math.min(1, partial.thickness ?? s.dimensions.thickness)),
      };

      const resampleNeeded = partial.thickness !== undefined && partial.thickness !== s.dimensions.thickness;
      let remaining = DOMINO_LIMIT;
      const nextPaths = s.paths.map((p) => {
        if (resampleNeeded) {
          const r = resamplePath(p, s.gap, nextDims, Math.max(2, remaining));
          remaining = Math.max(0, remaining - r.tiles.length);
          return r;
        }
        return {
          ...p,
          dimensions: { ...nextDims },
          tiles: p.tiles.map((t) => ({ ...t, dimensions: { ...nextDims } })),
        };
      });

      const colored = recolorPaths(nextPaths, s.palette, s.colorMode, s.customColor);
      set({
        dimensions: nextDims,
        paths: colored,
        isModified: true,
        playbackStatus: 'idle',
        metrics: initialMetrics(colored),
      });
      persist();
    },

    setGap: (rawGap) => {
      const gap = Math.max(0.5, Math.min(6, Number(rawGap.toFixed(2))));
      const s = get();
      let remaining = DOMINO_LIMIT;
      const nextPaths = s.paths.map((p) => {
        const resampled = resamplePath(p, gap, s.dimensions, Math.max(2, remaining));
        remaining = Math.max(0, remaining - resampled.tiles.length);
        return resampled;
      });
      const colored = recolorPaths(nextPaths, s.palette, s.colorMode, s.customColor);
      set({
        gap,
        paths: colored,
        isModified: true,
        playbackStatus: 'idle',
        metrics: initialMetrics(colored),
      });
      persist();
    },

    setPhysics: (partial) => {
      const s = get();
      const next: PhysicsSettings = {
        gravityScale: Math.max(0.2, Math.min(2.0, partial.gravityScale ?? s.physics.gravityScale)),
        friction: Math.max(0, Math.min(1.0, partial.friction ?? s.physics.friction)),
      };
      set({ physics: next, isModified: true });
      persist();
    },

    undo: () => {
      const s = get();
      if (s.past.length === 0) return;
      const prev = s.past[s.past.length - 1];
      const nextPast = s.past.slice(0, -1);
      const nextFuture = [snapshotHistory(s), ...s.future].slice(0, MAX_HISTORY);
      set({
        paths: prev.paths,
        palette: prev.palette,
        colorMode: prev.colorMode,
        customColor: prev.customColor,
        dimensions: prev.dimensions,
        gap: prev.gap,
        past: nextPast,
        future: nextFuture,
        playbackStatus: 'idle',
        selectedTileId: null,
        selectedPathId: null,
        metrics: initialMetrics(prev.paths),
      });
      persist();
    },

    redo: () => {
      const s = get();
      if (s.future.length === 0) return;
      const next = s.future[0];
      const nextFuture = s.future.slice(1);
      const nextPast = [...s.past, snapshotHistory(s)].slice(-MAX_HISTORY);
      set({
        paths: next.paths,
        palette: next.palette,
        colorMode: next.colorMode,
        customColor: next.customColor,
        dimensions: next.dimensions,
        gap: next.gap,
        past: nextPast,
        future: nextFuture,
        playbackStatus: 'idle',
        selectedTileId: null,
        selectedPathId: null,
        metrics: initialMetrics(next.paths),
      });
      persist();
    },

    restoreSaved: () => {
      const s = get();
      if (s.presetSlug && isValidPresetSlug(s.presetSlug)) {
        get().applyPreset(s.presetSlug);
      } else {
        get().resetToFreshStarter();
      }
    },

    setPlaybackStatus: (playbackStatus) => set({ playbackStatus }),
    setSpeed: (speed) => set({ speed }),
    setCameraMode: (cameraMode) => set({ cameraMode }),
    setMetrics: (metrics) => set({ metrics }),

    triggerPlay: () => {
      const s = get();
      if (countTiles(s.paths) === 0) return;
      dominoAudio.unlockFromGesture();
      if (s.playbackStatus === 'paused') {
        set({ playbackStatus: 'playing' });
        return;
      }
      if (s.playbackStatus === 'finished') {
        set({
          playbackStatus: 'resetting',
          resetCommandId: s.resetCommandId + 1,
          playCommandId: s.playCommandId + 1,
        });
        return;
      }
      set({
        playbackStatus: 'playing',
        playCommandId: s.playCommandId + 1,
        manualPushTileId: null,
      });
    },

    triggerPause: () => {
      const s = get();
      if (s.playbackStatus === 'playing') {
        set({ playbackStatus: 'paused' });
      }
    },

    triggerReset: () => {
      const s = get();
      if (s.playbackStatus === 'idle') return;
      set({
        playbackStatus: 'resetting',
        resetCommandId: s.resetCommandId + 1,
        manualPushTileId: null,
      });
    },

    triggerReplay: () => {
      const s = get();
      if (countTiles(s.paths) === 0) return;
      dominoAudio.unlockFromGesture();
      set({
        playbackStatus: 'resetting',
        resetCommandId: s.resetCommandId + 1,
        playCommandId: s.playCommandId + 1,
        manualPushTileId: null,
      });
    },

    triggerManualPush: (tileId) => {
      const s = get();
      dominoAudio.unlockFromGesture();
      set({
        playbackStatus: 'playing',
        manualPushTileId: tileId,
        manualPushNonce: s.manualPushNonce + 1,
      });
    },
  };
});

export function getAllTiles(paths: DominoPath[]): DominoTile[] {
  return paths.flatMap((p) => p.tiles);
}
