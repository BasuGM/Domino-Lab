import {
  color as helperColor,
  generate as helperGenerate,
  limit as HELPER_LIMIT,
  orient as helperOrient,
  overlap as helperOverlap,
  palettes as helperPalettes,
  presets as helperPresets,
  sample as helperSample,
  size as HELPER_SIZE,
} from '../../helpers/presets.mjs';
import {
  clock as helperClock,
  fallen as helperFallen,
  pose as helperPose,
  resetProgress as helperResetProgress,
  speeds as HELPER_SPEEDS,
} from '../../helpers/playback.mjs';
import type {
  ColorMode,
  DominoDimensions,
  DominoPath,
  DominoTile,
  PaletteName,
  PlaybackSpeed,
  PresetCategory,
  PresetDefinition,
  ShapeKind,
} from './domino-types';

export const DOMINO_LIMIT = HELPER_LIMIT as number; // 250
export const DEFAULT_DIMENSIONS: DominoDimensions = {
  width: HELPER_SIZE.width,
  height: HELPER_SIZE.height,
  thickness: HELPER_SIZE.thickness,
};
export const DEFAULT_GAP_CM = 1.45; // clear gap ~1.45cm => centre-to-centre ~2.0cm

export const PLAYBACK_SPEEDS = HELPER_SPEEDS as readonly PlaybackSpeed[];

export const PALETTES = helperPalettes as unknown as Record<PaletteName, string[]>;
export const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[];

export const PRESET_DEFINITIONS: PresetDefinition[] = (
  helperPresets as Array<{
    name: string;
    slug: string;
    category: PresetCategory;
    palette: PaletteName;
  }>
).map((p) => {
  const paths = helperGenerate(p.slug) as Array<Array<unknown>>;
  return {
    name: p.name,
    slug: p.slug,
    category: p.category,
    palette: p.palette,
    pieceCount: paths.reduce((sum, path) => sum + path.length, 0),
    startsCount: paths.length,
  };
});

export function isValidPresetSlug(slug: string | null | undefined): slug is string {
  if (!slug) return false;
  return PRESET_DEFINITIONS.some((p) => p.slug === slug);
}

export function isValidPaletteName(name: string | null | undefined): name is PaletteName {
  if (!name) return false;
  return PALETTE_NAMES.includes(name as PaletteName);
}

export function getPresetDefinition(slug: string): PresetDefinition | undefined {
  return PRESET_DEFINITIONS.find((p) => p.slug === slug);
}

export function computeTileColor(
  palette: PaletteName,
  t: number,
  mode: ColorMode,
  index: number,
  customColor = '#299df1'
): string {
  if (mode === 'custom') {
    return /^#[0-9a-fA-F]{6}$/.test(customColor) ? customColor.toLowerCase() : '#299df1';
  }
  return helperColor(palette, t, mode, index) as string;
}

export function tilePose(
  tile: Pick<DominoTile, 'x' | 'z' | 'yaw'>,
  dimensions: DominoDimensions = DEFAULT_DIMENSIONS
): {
  position: [number, number, number];
  rotation: [number, number, number];
  halfExtents: [number, number, number];
  forward: [number, number, number];
} {
  return helperPose(tile, dimensions) as {
    position: [number, number, number];
    rotation: [number, number, number];
    halfExtents: [number, number, number];
    forward: [number, number, number];
  };
}

export function isTileFallen(q: { x: number; z: number }): boolean {
  return helperFallen(q) as boolean;
}

export function computeResetProgress(
  index: number,
  total: number,
  elapsedMs: number,
  reduced = false
): number {
  return helperResetProgress(index, total, elapsedMs, reduced) as number;
}

export function createFixedClock(step = 1 / 120) {
  return helperClock(step) as {
    reset: () => void;
    tick: (seconds: number, speed: number, advance: (dt: number) => void) => void;
  };
}

/**
 * Separating-axis overlap check supporting mixed domino dimensions.
 * Falls back to helpers/presets.mjs overlap when dimensions match.
 */
export function overlapTiles(
  a: Pick<DominoTile, 'x' | 'z' | 'yaw' | 'dimensions'>,
  b: Pick<DominoTile, 'x' | 'z' | 'yaw' | 'dimensions'>
): boolean {
  const sa = a.dimensions;
  const sb = b.dimensions;
  if (
    sa.width === sb.width &&
    sa.thickness === sb.thickness &&
    sa.height === sb.height
  ) {
    return helperOverlap(a, b, sa) as boolean;
  }

  const axes = (d: Pick<DominoTile, 'yaw'>): [[number, number], [number, number]] => [
    [Math.cos(d.yaw), -Math.sin(d.yaw)],
    [Math.sin(d.yaw), Math.cos(d.yaw)],
  ];
  const dotAbs = (u: [number, number], v: [number, number]) =>
    Math.abs(u[0] * v[0] + u[1] * v[1]);
  const radius = (
    d: Pick<DominoTile, 'yaw'>,
    s: DominoDimensions,
    v: [number, number]
  ) => {
    const [w, h] = axes(d);
    return (s.width * dotAbs(w, v) + s.thickness * dotAbs(h, v)) / 2;
  };

  const dx = a.x - b.x;
  const dz = a.z - b.z;
  const delta: [number, number] = [dx, dz];
  return [...axes(a), ...axes(b)].every(
    (axis) => dotAbs(delta, axis) < radius(a, sa, axis) + 0.001 + radius(b, sb, axis)
  );
}

export function polylineLength(points: [number, number][], loop = false): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  if (loop && points.length >= 3) {
    total += Math.hypot(
      points[0][0] - points[points.length - 1][0],
      points[0][1] - points[points.length - 1][1]
    );
  }
  return total;
}

export function filterStrokeJitter(
  rawPoints: [number, number][],
  minStepCm = 0.65
): [number, number][] {
  if (rawPoints.length <= 1) return rawPoints;
  const out: [number, number][] = [rawPoints[0]];
  for (let i = 1; i < rawPoints.length; i++) {
    const prev = out[out.length - 1];
    const curr = rawPoints[i];
    if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) >= minStepCm) {
      out.push(curr);
    }
  }
  const lastRaw = rawPoints[rawPoints.length - 1];
  const lastOut = out[out.length - 1];
  if (Math.hypot(lastRaw[0] - lastOut[0], lastRaw[1] - lastOut[1]) > 0.15) {
    out.push(lastRaw);
  }
  return out;
}

export function buildPathFromStroke(options: {
  id: string;
  sourcePoints: [number, number][];
  loop?: boolean;
  gap: number;
  dimensions: DominoDimensions;
  palette: PaletteName;
  colorMode: ColorMode;
  customColor: string;
  maxCount?: number;
  explicitCount?: number;
  colorOffset?: number;
  colorTotal?: number;
}): DominoPath | null {
  const {
    id,
    sourcePoints,
    loop = false,
    gap,
    dimensions,
    palette,
    colorMode,
    customColor,
    maxCount = DOMINO_LIMIT,
    explicitCount,
    colorOffset = 0,
    colorTotal,
  } = options;

  if (sourcePoints.length < (loop ? 3 : 2)) return null;
  const length = polylineLength(sourcePoints, loop);
  if (!Number.isFinite(length) || length <= 0.1) return null;

  const pitch = Math.max(0.4, dimensions.thickness + gap);
  const rawCount =
    explicitCount !== undefined
      ? explicitCount
      : loop
        ? Math.floor(length / pitch)
        : 1 + Math.floor(length / pitch);

  const minCount = loop ? 3 : 2;
  if (rawCount < minCount) return null;
  const count = Math.min(rawCount, Math.min(maxCount, DOMINO_LIMIT));
  if (count < minCount) return null;

  const sampled = helperSample(sourcePoints, count, loop) as [number, number][];
  const oriented = helperOrient(sampled, loop) as Array<{
    x: number;
    z: number;
    yaw: number;
  }>;

  const denom = Math.max(1, (colorTotal ?? count) - 1);
  const tiles: DominoTile[] = oriented.map((item, idx) => {
    const globalIdx = colorOffset + idx;
    return {
      id: `${id}-${idx}`,
      pathId: id,
      indexInPath: idx,
      x: item.x,
      z: item.z,
      yaw: item.yaw,
      color: computeTileColor(palette, globalIdx / denom, colorMode, globalIdx, customColor),
      dimensions: { ...dimensions },
    };
  });

  return {
    id,
    sourcePoints: sourcePoints.map(([x, z]) => [x, z]),
    loop,
    gap,
    dimensions: { ...dimensions },
    palette,
    colorMode,
    customColor,
    tiles,
  };
}

/**
 * Recolor all paths sequentially across the canvas.
 */
export function recolorPaths(
  paths: DominoPath[],
  palette: PaletteName,
  colorMode: ColorMode,
  customColor: string
): DominoPath[] {
  const total = paths.reduce((sum, p) => sum + p.tiles.length, 0);
  const denom = Math.max(1, total - 1);
  let cursor = 0;
  return paths.map((path) => ({
    ...path,
    palette,
    colorMode,
    customColor,
    tiles: path.tiles.map((tile) => {
      const i = cursor++;
      return {
        ...tile,
        color: computeTileColor(palette, i / denom, colorMode, i, customColor),
      };
    }),
  }));
}

/**
 * Convert a catalog preset into editable DominoPaths (preserving original centrelines for spacing resampling).
 */
export function generatePresetPaths(
  slug: string,
  overridePalette?: PaletteName,
  idPrefix = 'preset'
): DominoPath[] {
  const def = getPresetDefinition(slug) ?? PRESET_DEFINITIONS[1];
  const palette = overridePalette && isValidPaletteName(overridePalette) ? overridePalette : def.palette;
  const rawPaths = helperGenerate(def.slug) as Array<
    Array<{ x: number; z: number; yaw: number; id: string; color: string }>
  >;

  const loopSlugs = new Set(['heart', 'concentric-circles', 'infinity', 'butterfly', 'flower']);
  const isLoop = loopSlugs.has(def.slug);

  const total = rawPaths.reduce((sum, p) => sum + p.length, 0);
  const denom = Math.max(1, total - 1);
  let cursor = 0;

  return rawPaths.map((rawPath, pathIdx) => {
    const pathId = `${idPrefix}-${def.slug}-${pathIdx}`;
    const sourcePoints: [number, number][] = rawPath.map((t) => [t.x, t.z]);
    const avgPitch =
      rawPath.length > 1
        ? polylineLength(sourcePoints, isLoop) / (isLoop ? rawPath.length : rawPath.length - 1)
        : DEFAULT_DIMENSIONS.thickness + DEFAULT_GAP_CM;
    const gap = Math.max(0.5, Math.min(6, Number((avgPitch - DEFAULT_DIMENSIONS.thickness).toFixed(2))));

    const tiles: DominoTile[] = rawPath.map((t, k) => {
      const globalIdx = cursor++;
      const tileColor = overridePalette
        ? computeTileColor(palette, globalIdx / denom, 'gradient', globalIdx)
        : t.color;
      return {
        id: `${pathId}-${k}`,
        pathId,
        indexInPath: k,
        x: t.x,
        z: t.z,
        yaw: t.yaw,
        color: tileColor,
        dimensions: { ...DEFAULT_DIMENSIONS },
      };
    });

    return {
      id: pathId,
      sourcePoints,
      loop: isLoop,
      gap,
      dimensions: { ...DEFAULT_DIMENSIONS },
      palette,
      colorMode: 'gradient' as ColorMode,
      customColor: PALETTES[palette][0],
      tiles,
    };
  });
}

/**
 * Default 40-piece gentle curve for a fresh Playground workspace.
 */
export function generateStarterCurvePaths(
  palette: PaletteName = 'Rainbow',
  colorMode: ColorMode = 'gradient',
  customColor = '#299df1'
): DominoPath[] {
  const pts: [number, number][] = Array.from({ length: 120 }, (_, i) => {
    const t = i / 119;
    const x = -38 + 76 * t;
    const z = Math.sin(t * Math.PI * 1.45 - 0.35) * 11;
    return [x, z];
  });
  const path = buildPathFromStroke({
    id: 'starter-0',
    sourcePoints: pts,
    loop: false,
    gap: 1.5,
    dimensions: { ...DEFAULT_DIMENSIONS },
    palette,
    colorMode,
    customColor,
    explicitCount: 40,
  });
  return path ? [path] : [];
}

/**
 * Build interactive shape centrelines centered at (cx, cz) with radius `radiusCm`.
 * Reuses supplied curves + rounded five-point radial star for Star.
 */
export function buildShapeSourceCurves(
  kind: ShapeKind,
  cx: number,
  cz: number,
  radiusCm: number
): Array<{ points: [number, number][]; loop: boolean }> {
  const r = Math.max(6, Math.min(48, radiusCm));
  const T = Math.PI * 2;
  const N = 160;

  if (kind === 'circle') {
    const pts: [number, number][] = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * T;
      return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
    });
    return [{ points: pts, loop: true }];
  }

  if (kind === 'spiral') {
    const scale = r / 20;
    const pts: [number, number][] = Array.from({ length: 240 }, (_, i) => {
      const t = i / 239;
      const a = 2.5 * T * t;
      const rad = (20 - 13.5 * t) * scale;
      return [cx + Math.cos(a) * rad, cz + Math.sin(a) * rad];
    });
    return [{ points: pts, loop: false }];
  }

  if (kind === 'wave') {
    const pts: [number, number][] = Array.from({ length: N }, (_, i) => {
      const t = i / (N - 1);
      const x = cx - r * 1.5 + t * r * 3.0;
      const z = cz + Math.sin(t * 2 * T) * (r * 0.28);
      return [x, z];
    });
    return [{ points: pts, loop: false }];
  }

  if (kind === 'heart') {
    const s = r / 26;
    const pts: [number, number][] = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * T;
      const x = cx + 26 * s * Math.sin(a) * (1 - 0.46 * Math.cos(a) ** 2);
      const z = cz + (-23 * Math.cos(a) + 12 * Math.cos(2 * a)) * s;
      return [x, z];
    });
    return [{ points: pts, loop: true }];
  }

  if (kind === 'star') {
    // Rounded five-point radial star
    const pts: [number, number][] = Array.from({ length: 200 }, (_, i) => {
      const a = (i / 200) * T - Math.PI / 2;
      const rad = r * (0.76 + 0.24 * Math.cos(5 * a));
      return [cx + Math.cos(a) * rad, cz + Math.sin(a) * rad];
    });
    return [{ points: pts, loop: true }];
  }

  // Infinity: two separate lobes to avoid intersecting colliders
  const s = r / 28;
  return [0, 1].map((j) => {
    const pts: [number, number][] = Array.from({ length: N }, (_, i) => {
      const t = i / N;
      const a = T * t + j * Math.PI;
      const x = cx + ((j ? 19 : -19) + 17 * Math.cos(a)) * s;
      const z = cz + 12 * Math.sin(a) * (1 - 0.55 * Math.cos(T * t)) * (j ? -1 : 1) * s;
      return [x, z];
    });
    return { points: pts, loop: true };
  });
}

/**
 * Split a path when erasing a tile at `tileId`.
 * Erasing a middle piece splits the path cleanly into two independent paths.
 */
export function eraseTileFromPaths(paths: DominoPath[], tileId: string): DominoPath[] {
  const result: DominoPath[] = [];

  for (const path of paths) {
    const idx = path.tiles.findIndex((t) => t.id === tileId);
    if (idx === -1) {
      result.push(path);
      continue;
    }

    if (path.loop && path.tiles.length > 2) {
      // Opening a closed loop creates one open path starting right after the erased tile
      const reordered = [...path.tiles.slice(idx + 1), ...path.tiles.slice(0, idx)];
      if (reordered.length >= 1) {
        const nextId = `${path.id}-open`;
        const pts: [number, number][] = reordered.map((t) => [t.x, t.z]);
        const oriented =
          reordered.length >= 2
            ? (helperOrient(pts, false) as Array<{ x: number; z: number; yaw: number }>)
            : [{ x: reordered[0].x, z: reordered[0].z, yaw: reordered[0].yaw }];
        result.push({
          ...path,
          id: nextId,
          loop: false,
          sourcePoints: pts,
          tiles: reordered.map((t, k) => ({
            ...t,
            id: `${nextId}-${k}`,
            pathId: nextId,
            indexInPath: k,
            yaw: oriented[k].yaw,
          })),
        });
      }
      continue;
    }

    const left = path.tiles.slice(0, idx);
    const right = path.tiles.slice(idx + 1);

    if (left.length >= 1) {
      const leftId = right.length >= 1 ? `${path.id}-a` : path.id;
      result.push({
        ...path,
        id: leftId,
        loop: false,
        sourcePoints: left.map((t) => [t.x, t.z]),
        tiles: left.map((t, k) => ({
          ...t,
          id: `${leftId}-${k}`,
          pathId: leftId,
          indexInPath: k,
        })),
      });
    }

    if (right.length >= 1) {
      const rightId = left.length >= 1 ? `${path.id}-b` : path.id;
      result.push({
        ...path,
        id: rightId,
        loop: false,
        sourcePoints: right.map((t) => [t.x, t.z]),
        tiles: right.map((t, k) => ({
          ...t,
          id: `${rightId}-${k}`,
          pathId: rightId,
          indexInPath: k,
        })),
      });
    }
  }

  return result;
}

/**
 * Resample a path from its original centreline when spacing or dimensions change.
 */
export function resamplePath(
  path: DominoPath,
  gap: number,
  dimensions: DominoDimensions,
  maxCount = DOMINO_LIMIT
): DominoPath {
  if (path.sourcePoints.length < (path.loop ? 3 : 2)) {
    return {
      ...path,
      gap,
      dimensions: { ...dimensions },
      tiles: path.tiles.map((t) => ({ ...t, dimensions: { ...dimensions } })),
    };
  }
  const rebuilt = buildPathFromStroke({
    id: path.id,
    sourcePoints: path.sourcePoints,
    loop: path.loop,
    gap,
    dimensions,
    palette: path.palette,
    colorMode: path.colorMode,
    customColor: path.customColor,
    maxCount,
  });
  return rebuilt ?? { ...path, gap, dimensions: { ...dimensions } };
}

/**
 * Find colliding tile IDs across a set of candidate tiles and existing tiles.
 */
export function findOverlappingTileIds(
  candidates: DominoTile[],
  existing: DominoTile[]
): Set<string> {
  const bad = new Set<string>();
  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    for (let j = i + 1; j < candidates.length; j++) {
      if (overlapTiles(a, candidates[j])) {
        bad.add(a.id);
        bad.add(candidates[j].id);
      }
    }
    for (let j = 0; j < existing.length; j++) {
      if (overlapTiles(a, existing[j])) {
        bad.add(a.id);
      }
    }
  }
  return bad;
}

/**
 * Compute bounding box (in metres) of a list of tiles for camera framing.
 */
export function computeBoundsMetres(tiles: DominoTile[]): {
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  radius: number;
} {
  if (tiles.length === 0) {
    return { centerX: 0, centerZ: 0, width: 0.4, depth: 0.4, radius: 0.28 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const t of tiles) {
    const xm = t.x / 100;
    const zm = t.z / 100;
    if (xm < minX) minX = xm;
    if (xm > maxX) maxX = xm;
    if (zm < minZ) minZ = zm;
    if (zm > maxZ) maxZ = zm;
  }
  const width = Math.max(0.16, maxX - minX + 0.06);
  const depth = Math.max(0.16, maxZ - minZ + 0.06);
  return {
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
    width,
    depth,
    radius: Math.hypot(width / 2, depth / 2),
  };
}
