import type {
  ColorMode,
  DominoDimensions,
  DominoPath,
  DominoTile,
  PaletteName,
  PhysicsSettings,
  WorkspaceSnapshot,
} from './domino-types';
import {
  DEFAULT_DIMENSIONS,
  DEFAULT_GAP_CM,
  DOMINO_LIMIT,
  isValidPaletteName,
  isValidPresetSlug,
} from './presets-bridge';
import { PHYSICS_CONFIG } from './physics-config';

export const WORKSPACE_STORAGE_KEY = 'dominolab:workspace:v1';
export const GALLERY_STATE_KEY = 'dominolab:gallery:v1';

const COLOR_MODES: ColorMode[] = ['gradient', 'solid', 'alternating', 'custom'];

function isFiniteInRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

function validateDimensions(raw: unknown): DominoDimensions | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  if (
    !isFiniteInRange(d.width, 1, 3) ||
    !isFiniteInRange(d.height, 2, 6) ||
    !isFiniteInRange(d.thickness, 0.3, 1)
  ) {
    return null;
  }
  return { width: d.width, height: d.height, thickness: d.thickness };
}

function validateTile(raw: unknown, fallbackPathId: string, index: number): DominoTile | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const dims = validateDimensions(t.dimensions);
  if (
    typeof t.id !== 'string' ||
    !t.id.trim() ||
    !isFiniteInRange(t.x, -500, 500) ||
    !isFiniteInRange(t.z, -500, 500) ||
    !isFiniteInRange(t.yaw, -Math.PI * 8, Math.PI * 8) ||
    typeof t.color !== 'string' ||
    !/^#[0-9a-fA-F]{6}$/.test(t.color) ||
    !dims
  ) {
    return null;
  }
  return {
    id: t.id,
    pathId: typeof t.pathId === 'string' && t.pathId ? t.pathId : fallbackPathId,
    indexInPath:
      typeof t.indexInPath === 'number' && Number.isInteger(t.indexInPath) && t.indexInPath >= 0
        ? t.indexInPath
        : index,
    x: t.x,
    z: t.z,
    yaw: t.yaw,
    color: t.color.toLowerCase(),
    dimensions: dims,
  };
}

function validatePath(raw: unknown, idx: number): DominoPath | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const id = typeof p.id === 'string' && p.id.trim() ? p.id : `path-${idx}`;
  const dims = validateDimensions(p.dimensions) ?? { ...DEFAULT_DIMENSIONS };
  const gap = isFiniteInRange(p.gap, 0.5, 6) ? p.gap : DEFAULT_GAP_CM;
  const palette: PaletteName = isValidPaletteName(p.palette as string)
    ? (p.palette as PaletteName)
    : 'Rainbow';
  const colorMode: ColorMode = COLOR_MODES.includes(p.colorMode as ColorMode)
    ? (p.colorMode as ColorMode)
    : 'gradient';
  const customColor =
    typeof p.customColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.customColor)
      ? p.customColor.toLowerCase()
      : '#299df1';
  const loop = Boolean(p.loop);

  if (!Array.isArray(p.tiles)) return null;
  const tiles: DominoTile[] = [];
  for (let i = 0; i < p.tiles.length; i++) {
    const valid = validateTile(p.tiles[i], id, i);
    if (!valid) return null;
    tiles.push(valid);
  }
  if (tiles.length === 0) return null;

  const sourcePoints: [number, number][] = [];
  if (Array.isArray(p.sourcePoints)) {
    for (const pt of p.sourcePoints) {
      if (
        Array.isArray(pt) &&
        pt.length === 2 &&
        isFiniteInRange(pt[0], -500, 500) &&
        isFiniteInRange(pt[1], -500, 500)
      ) {
        sourcePoints.push([pt[0], pt[1]]);
      }
    }
  }
  if (sourcePoints.length < 2) {
    for (const t of tiles) sourcePoints.push([t.x, t.z]);
  }

  return {
    id,
    sourcePoints,
    loop,
    gap,
    dimensions: dims,
    palette,
    colorMode,
    customColor,
    tiles,
  };
}

export function validateWorkspaceSnapshot(raw: unknown): WorkspaceSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return null;
  if (!Array.isArray(obj.paths)) return null;

  const paths: DominoPath[] = [];
  let totalTiles = 0;
  const seenTileIds = new Set<string>();

  for (let i = 0; i < obj.paths.length; i++) {
    const path = validatePath(obj.paths[i], i);
    if (!path) return null;
    for (const t of path.tiles) {
      if (seenTileIds.has(t.id)) return null;
      seenTileIds.add(t.id);
    }
    totalTiles += path.tiles.length;
    if (totalTiles > DOMINO_LIMIT) return null;
    paths.push(path);
  }

  const dims = validateDimensions(obj.dimensions) ?? { ...DEFAULT_DIMENSIONS };
  const gap = isFiniteInRange(obj.gap, 0.5, 6) ? obj.gap : DEFAULT_GAP_CM;
  const palette: PaletteName = isValidPaletteName(obj.palette as string)
    ? (obj.palette as PaletteName)
    : 'Rainbow';
  const colorMode: ColorMode = COLOR_MODES.includes(obj.colorMode as ColorMode)
    ? (obj.colorMode as ColorMode)
    : 'gradient';
  const customColor =
    typeof obj.customColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(obj.customColor)
      ? obj.customColor.toLowerCase()
      : '#299df1';

  const rawPhys = obj.physics as Record<string, unknown> | undefined;
  const physics: PhysicsSettings = {
    gravityScale:
      rawPhys && isFiniteInRange(rawPhys.gravityScale, 0.2, 2.0) ? rawPhys.gravityScale : 1.0,
    friction:
      rawPhys && isFiniteInRange(rawPhys.friction, 0, 1)
        ? rawPhys.friction
        : PHYSICS_CONFIG.defaultFriction,
  };

  const name =
    typeof obj.name === 'string' && obj.name.trim().length > 0
      ? obj.name.trim().slice(0, 64)
      : 'Untitled Arrangement';
  const presetSlug =
    typeof obj.presetSlug === 'string' && isValidPresetSlug(obj.presetSlug)
      ? obj.presetSlug
      : null;

  return {
    version: 1,
    name,
    presetSlug,
    paths,
    palette,
    colorMode,
    customColor,
    dimensions: dims,
    gap,
    physics,
    isModified: Boolean(obj.isModified),
  };
}

export function loadSavedWorkspace(): WorkspaceSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const valid = validateWorkspaceSnapshot(parsed);
    if (!valid) {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
      return null;
    }
    return valid;
  } catch {
    return null;
  }
}

export function saveWorkspaceSnapshot(snapshot: WorkspaceSnapshot): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    // Storage unavailable or full — gracefully continue in memory
    return false;
  }
}

export function clearSavedWorkspace(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export interface GalleryViewState {
  category: 'All' | 'Geometric' | 'Organic' | 'Patterns';
  sort: 'featured' | 'count' | 'name';
  scrollY: number;
}

export function loadGalleryState(): GalleryViewState {
  const fallback: GalleryViewState = { category: 'All', sort: 'featured', scrollY: 0 };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.sessionStorage.getItem(GALLERY_STATE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GalleryViewState>;
    const category = ['All', 'Geometric', 'Organic', 'Patterns'].includes(parsed.category ?? '')
      ? (parsed.category as GalleryViewState['category'])
      : 'All';
    const sort = ['featured', 'count', 'name'].includes(parsed.sort ?? '')
      ? (parsed.sort as GalleryViewState['sort'])
      : 'featured';
    const scrollY =
      typeof parsed.scrollY === 'number' && Number.isFinite(parsed.scrollY) && parsed.scrollY >= 0
        ? parsed.scrollY
        : 0;
    return { category, sort, scrollY };
  } catch {
    return fallback;
  }
}

export function saveGalleryState(state: GalleryViewState): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(GALLERY_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}
