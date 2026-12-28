export type PaletteName =
  | 'Rainbow'
  | 'Sunset'
  | 'Ocean'
  | 'Candy'
  | 'Citrus'
  | 'Forest'
  | 'Aurora'
  | 'Monochrome';

export type PresetCategory = 'Geometric' | 'Organic' | 'Patterns';

export type ColorMode = 'gradient' | 'solid' | 'alternating' | 'custom';

export type ToolId = 'select' | 'draw' | 'line' | 'shapes' | 'eraser' | 'push';

export type ShapeKind = 'circle' | 'spiral' | 'wave' | 'heart' | 'star' | 'infinity';

export type CameraMode = 'isometric' | 'top' | 'cinematic';

export type PlaybackSpeed = 0.25 | 0.5 | 1 | 2;

export type PlaybackStatus = 'idle' | 'playing' | 'paused' | 'finished' | 'resetting';

export interface DominoDimensions {
  width: number;     // cm (1 - 3, default 1.6)
  height: number;    // cm (2 - 6, default 4.0)
  thickness: number; // cm (0.3 - 1, default 0.55)
}

export interface DominoTile {
  id: string;
  pathId: string;
  indexInPath: number;
  x: number;         // cm
  z: number;         // cm
  yaw: number;       // radians, local +Z faces next tile
  color: string;     // #rrggbb
  dimensions: DominoDimensions;
}

export interface DominoPath {
  id: string;
  sourcePoints: [number, number][]; // original centreline points in cm
  loop: boolean;
  gap: number;       // clear gap in cm (0.5 - 6)
  dimensions: DominoDimensions;
  palette: PaletteName;
  colorMode: ColorMode;
  customColor: string;
  tiles: DominoTile[];
}

export interface PhysicsSettings {
  gravityScale: number; // 0.2 - 2.0 (default 1.0)
  friction: number;     // 0.0 - 1.0 (default 0.65)
}

export interface PlaybackMetrics {
  fallen: number;
  total: number;
  elapsedSec: number;
  percent: number;
  startsCount: number;
  firstStallIndex: number | null;
}

export interface WorkspaceSnapshot {
  version: 1;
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
}

export interface PresetDefinition {
  name: string;
  slug: string;
  category: PresetCategory;
  palette: PaletteName;
  pieceCount: number;
  startsCount: number;
}
