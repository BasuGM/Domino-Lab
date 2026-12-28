'use client';

import dynamic from 'next/dynamic';
import type { DominoSimCanvasProps, PreviewTileSpec } from './DominoSimCanvas';

export type { DominoSimCanvasProps, PreviewTileSpec };

export const LazyDominoSimCanvas = dynamic<DominoSimCanvasProps>(
  () => import('./DominoSimCanvas').then((m) => m.DominoSimCanvas),
  {
    ssr: false,
    loading: () => null,
  }
);
