import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DIMENSIONS,
  DOMINO_LIMIT,
  PALETTE_NAMES,
  PRESET_DEFINITIONS,
  buildPathFromStroke,
  buildShapeSourceCurves,
  eraseTileFromPaths,
  findOverlappingTileIds,
  generatePresetPaths,
  generateStarterCurvePaths,
  isValidPaletteName,
  isValidPresetSlug,
  overlapTiles,
  resamplePath,
} from '../src/lib/presets-bridge';
import { validateWorkspaceSnapshot } from '../src/lib/storage';
import { computePushImpulse } from '../src/lib/physics-config';

describe('DominoLab Core Geometry & Presets', () => {
  it('exposes all 12 presets and 8 palettes', () => {
    assert.equal(PRESET_DEFINITIONS.length, 12);
    assert.equal(PALETTE_NAMES.length, 8);
    assert.ok(isValidPresetSlug('rainbow-spiral'));
    assert.ok(!isValidPresetSlug('non-existent'));
    assert.ok(isValidPaletteName('Monochrome'));
    assert.ok(!isValidPaletteName('NeonTrash'));
  });

  it('generates 40-piece default starter curve without overlaps', () => {
    const paths = generateStarterCurvePaths('Rainbow');
    assert.equal(paths.length, 1);
    assert.equal(paths[0].tiles.length, 40);
    const overlaps = findOverlappingTileIds(paths[0].tiles, []);
    assert.equal(overlaps.size, 0);
  });

  it('detects mixed-dimension overlaps accurately', () => {
    const a = {
      x: 0,
      z: 0,
      yaw: 0,
      dimensions: { width: 3.0, height: 4.0, thickness: 1.0 },
    };
    const bNear = {
      x: 1.9,
      z: 0,
      yaw: 0,
      dimensions: { width: 1.2, height: 4.0, thickness: 0.4 },
    };
    const bFar = {
      x: 2.5,
      z: 0,
      yaw: 0,
      dimensions: { width: 1.2, height: 4.0, thickness: 0.4 },
    };
    assert.equal(overlapTiles(a, bNear), true);
    assert.equal(overlapTiles(a, bFar), false);
  });

  it('rejects zero-length strokes and respects open line sample formula', () => {
    const zero = buildPathFromStroke({
      id: 'z',
      sourcePoints: [
        [0, 0],
        [0, 0],
      ],
      gap: 1.45,
      dimensions: DEFAULT_DIMENSIONS,
      palette: 'Rainbow',
      colorMode: 'gradient',
      customColor: '#299df1',
    });
    assert.equal(zero, null);

    // L = 20 cm, thickness = 0.55, gap = 1.45 -> pitch = 2.0 -> 1 + floor(20/2) = 11
    const line = buildPathFromStroke({
      id: 'l',
      sourcePoints: [
        [0, 0],
        [20, 0],
      ],
      gap: 1.45,
      dimensions: DEFAULT_DIMENSIONS,
      palette: 'Rainbow',
      colorMode: 'gradient',
      customColor: '#299df1',
    });
    assert.ok(line);
    assert.equal(line.tiles.length, 11);
  });

  it('splits an open path cleanly when erasing a middle piece', () => {
    const paths = generateStarterCurvePaths('Rainbow');
    const midId = paths[0].tiles[20].id;
    const after = eraseTileFromPaths(paths, midId);
    assert.equal(after.length, 2);
    assert.equal(after[0].tiles.length, 20);
    assert.equal(after[1].tiles.length, 19);
  });

  it('resamples original centreline when clear gap changes', () => {
    const paths = generateStarterCurvePaths('Ocean');
    const wider = resamplePath(paths[0], 3.0, DEFAULT_DIMENSIONS);
    const tighter = resamplePath(paths[0], 0.8, DEFAULT_DIMENSIONS);
    assert.ok(wider.tiles.length < paths[0].tiles.length);
    assert.ok(tighter.tiles.length > paths[0].tiles.length);
  });

  it('generates all 6 interactive shapes including rounded 5-point radial star', () => {
    for (const kind of ['circle', 'spiral', 'wave', 'heart', 'star', 'infinity'] as const) {
      const curves = buildShapeSourceCurves(kind, 0, 0, 18);
      assert.ok(curves.length >= 1);
      assert.ok(curves[0].points.length >= 100);
    }
  });
});

describe('Workspace Persistence Validation', () => {
  it('accepts valid versioned snapshots and rejects corrupt/over-quota payloads', () => {
    const paths = generatePresetPaths('the-first-push');
    const valid = validateWorkspaceSnapshot({
      version: 1,
      name: 'My Run',
      presetSlug: 'the-first-push',
      paths,
      palette: 'Sunset',
      colorMode: 'gradient',
      customColor: '#ff5548',
      dimensions: DEFAULT_DIMENSIONS,
      gap: 1.45,
      physics: { gravityScale: 1, friction: 0.58 },
      isModified: true,
    });
    assert.ok(valid);
    assert.equal(valid.paths[0].tiles.length, 20);

    // Reject wrong version
    assert.equal(validateWorkspaceSnapshot({ version: 2, paths }), null);

    // Reject NaN coordinate
    const badNaN = structuredClone(valid);
    badNaN.paths[0].tiles[0].x = Number.NaN;
    assert.equal(validateWorkspaceSnapshot(badNaN), null);

    // Reject over 250 quota
    const huge = structuredClone(valid);
    huge.paths[0].tiles = Array.from({ length: DOMINO_LIMIT + 1 }, (_, i) => ({
      ...valid.paths[0].tiles[0],
      id: `extra-${i}`,
      indexInPath: i,
    }));
    assert.equal(validateWorkspaceSnapshot(huge), null);
  });
});

describe('Physics Push Impulse Calibration', () => {
  it('applies forward impulse at 80% height and scales with gravity', () => {
    const g1 = computePushImpulse([0, 0.02, 0], [0, 0, 1], DEFAULT_DIMENSIONS, 1.0);
    const g2 = computePushImpulse([0, 0.02, 0], [0, 0, 1], DEFAULT_DIMENSIONS, 2.0);
    // 80% height of 4cm = 3.2cm = 0.032m
    assert.ok(Math.abs(g1.point[1] - 0.032) < 1e-6);
    assert.ok(g2.impulse[2] > g1.impulse[2]);
  });
});
