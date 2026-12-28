'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import {
  CuboidCollider,
  Physics,
  RigidBody,
  useRapier,
  type RapierRigidBody,
} from '@react-three/rapier';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type {
  CameraMode,
  DominoPath,
  DominoTile,
  PhysicsSettings,
  PlaybackMetrics,
  PlaybackSpeed,
  PlaybackStatus,
} from '@/lib/domino-types';
import {
  computeBoundsMetres,
  computeResetProgress,
  createFixedClock,
  isTileFallen,
  tilePose,
} from '@/lib/presets-bridge';
import {
  PHYSICS_CONFIG,
  computePushImpulse,
  configureRapierWorld,
} from '@/lib/physics-config';
import {
  createDominoMaterial,
  getSharedUnitDominoGeometry,
} from './DominoGeometry';
import { StudioLighting } from './StudioLighting';
import { WebGLErrorBoundary, isWebGLAvailable, PlanViewSvg } from './WebGLFallback';
import { dominoAudio } from '@/lib/audio';

export interface PreviewTileSpec {
  id: string;
  x: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
  thickness: number;
  color: string;
  invalid?: boolean;
}

export interface DominoSimCanvasProps {
  paths: DominoPath[];
  status: PlaybackStatus;
  speed: PlaybackSpeed;
  cameraMode?: CameraMode;
  physics?: PhysicsSettings;
  reducedMotion?: boolean;
  showGrid?: boolean;
  backgroundColor?: string;
  /** Initial camera offset multiplier for hero vs side-on spacing demo vs studio */
  cameraPreset?: 'hero' | 'studio' | 'side-on' | 'arc';
  /** Allow OrbitControls zoom/pan/rotate */
  interactiveCamera?: boolean;
  /** Disable OrbitControls rotate while user is actively drawing/dragging */
  orbitEnabled?: boolean;
  /** Optional selected tile/path highlight */
  selectedTileId?: string | null;
  selectedPathId?: string | null;
  /** Optional ghost preview tiles during draw/line/shape tools */
  previewTiles?: PreviewTileSpec[];
  /** Optional world-space stall marker index (for Spacing Demo) */
  stallTileIndex?: number | null;
  /** Optional color wave sweep timestamp to smoothly animate palette changes */
  colorWaveTrigger?: number;
  /** Nonce counters for playback commands */
  playCommandId?: number;
  resetCommandId?: number;
  manualPushTileId?: string | null;
  manualPushNonce?: number;
  /** External camera action triggers (zoom in/out/fit) */
  cameraAction?: { type: 'zoomIn' | 'zoomOut' | 'fit'; nonce: number } | null;
  /** Callbacks */
  onStatusChange?: (status: PlaybackStatus) => void;
  onMetrics?: (metrics: PlaybackMetrics) => void;
  onTileClick?: (tile: DominoTile, event: ThreeEvent<MouseEvent>) => void;
  onFloorPointerDown?: (pointCm: [number, number], event: ThreeEvent<PointerEvent>) => void;
  onFloorPointerMove?: (pointCm: [number, number], event: ThreeEvent<PointerEvent>) => void;
  onFloorPointerUp?: (pointCm: [number, number], event: ThreeEvent<PointerEvent>) => void;
  onCameraUserInteract?: () => void;
  onSceneReady?: () => void;
  /** Optional projected 2D position callback for the first tile (used by Hero annotation arrow) */
  onStarterScreenPos?: (pos: { x: number; y: number } | null) => void;
}

interface SavedTransform {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  scale: THREE.Vector3;
}

const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _euler = new THREE.Euler();
const _proj = new THREE.Vector3();

function computeCameraPlacement(
  bounds: { centerX: number; centerZ: number; width: number; depth: number; radius: number },
  cameraMode: CameraMode,
  cameraPreset: DominoSimCanvasProps['cameraPreset'],
  aspect: number
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const cx = bounds.centerX;
  const cz = bounds.centerZ;
  const safeAspect = Math.max(0.45, aspect);

  if (cameraPreset === 'side-on') {
    const span = Math.max(0.32, bounds.width);
    const dist = Math.max(0.32, span * 0.72, (span / safeAspect) * 0.62);
    return {
      position: new THREE.Vector3(cx, 0.068, cz + dist),
      target: new THREE.Vector3(cx, 0.02, cz),
    };
  }

  if (cameraPreset === 'arc') {
    const span = Math.max(0.38, bounds.width);
    const dist = Math.max(span * 0.9, (span / safeAspect) * 0.78);
    return {
      position: new THREE.Vector3(cx, 0.19, cz + dist),
      target: new THREE.Vector3(cx, 0.018, cz - 0.01),
    };
  }

  if (cameraMode === 'top') {
    const dist = Math.max(0.55, Math.max(bounds.width / safeAspect, bounds.depth) * 1.48);
    return {
      position: new THREE.Vector3(cx, dist, cz + 0.001),
      target: new THREE.Vector3(cx, 0, cz),
    };
  }

  // Exact Euclidean distance so full arrangement fits inside 36° vertical FOV with studio margin
  const vFovRad = (36 * Math.PI) / 180;
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * safeAspect);
  const halfW = bounds.width * 0.58;
  const halfD = bounds.depth * 0.58;
  const fitW = halfW / Math.tan(hFovRad / 2);
  const fitH = halfD / Math.tan(vFovRad / 2);

  if (cameraPreset === 'hero') {
    const viewDir = new THREE.Vector3(0.22, 0.78, 0.76).normalize();
    const dist = Math.max(bounds.radius * 2.15, fitW * 1.12, fitH * 1.04);
    const target = new THREE.Vector3(cx, 0.015, cz + 0.005);
    return {
      position: target.clone().addScaledVector(viewDir, dist),
      target,
    };
  }

  // Studio isometric view: generous margin around floating left rail & right Style panel
  const viewDir = new THREE.Vector3(0.32, 0.76, 0.78).normalize();
  const dist = Math.max(bounds.radius * 2.55, fitW * 1.62, fitH * 1.32);
  const desktopPanelOffset = safeAspect > 1.3 ? bounds.width * 0.08 : 0;
  const target = new THREE.Vector3(cx + desktopPanelOffset, 0.014, cz);
  return {
    position: target.clone().addScaledVector(viewDir, dist),
    target,
  };
}

/**
 * Inner R3F physics runner mounted ONLY while status is playing/paused/finished.
 * Owns the single fixed-dt clock and writes body poses directly to the shared InstancedMesh.
 */
function RapierSimulationLayer({
  paths,
  tiles,
  meshRef,
  status,
  speed,
  physics,
  manualPushTileId,
  manualPushNonce,
  playCommandId,
  savedEndTransformsRef,
  fallOrderRef,
  impactTargetRef,
  onStatusChange,
  onMetrics,
}: {
  paths: DominoPath[];
  tiles: DominoTile[];
  meshRef: React.RefObject<THREE.InstancedMesh | null>;
  status: PlaybackStatus;
  speed: PlaybackSpeed;
  physics: PhysicsSettings;
  manualPushTileId: string | null;
  manualPushNonce: number;
  playCommandId: number;
  savedEndTransformsRef: React.MutableRefObject<SavedTransform[]>;
  fallOrderRef: React.MutableRefObject<Map<string, number>>;
  impactTargetRef: React.MutableRefObject<THREE.Vector3 | null>;
  onStatusChange?: (status: PlaybackStatus) => void;
  onMetrics?: (metrics: PlaybackMetrics) => void;
}) {
  const { world, step } = useRapier();
  const { invalidate } = useThree();

  const bodyRefs = useRef<Array<RapierRigidBody | null>>([]);
  const clockRef = useRef(createFixedClock(PHYSICS_CONFIG.fixedDt));
  const simSecRef = useRef(0);
  const quietSecRef = useRef(0);
  const fallenSetRef = useRef<Set<string>>(new Set());
  const lastUiEmitRef = useRef(0);
  const initializedRef = useRef(false);
  const lastPlayCmdRef = useRef(-1);
  const lastManualNonceRef = useRef(-1);
  const hiddenRef = useRef(false);

  const poses = useMemo(
    () => tiles.map((t) => tilePose(t, t.dimensions)),
    [tiles]
  );

  // Track visibility to pause stepping when tab is hidden
  useEffect(() => {
    const onVis = () => {
      hiddenRef.current = document.hidden;
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Configure centimetre-scale integration parameters on world mount
  useEffect(() => {
    configureRapierWorld(world as unknown as Parameters<typeof configureRapierWorld>[0]);
    clockRef.current.reset();
    simSecRef.current = 0;
    quietSecRef.current = 0;
    fallenSetRef.current = new Set();
    fallOrderRef.current = new Map();
    initializedRef.current = false;
  }, [world, fallOrderRef]);

  const starterIndices = useMemo(() => {
    const set = new Set<number>();
    let offset = 0;
    for (const p of paths) {
      if (p.tiles.length > 0) set.add(offset);
      offset += p.tiles.length;
    }
    return Array.from(set);
  }, [paths]);

  const syncBodiesToMesh = useCallback(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const saved: SavedTransform[] = [];
    for (let i = 0; i < tiles.length; i++) {
      const rb = bodyRefs.current[i];
      const tile = tiles[i];
      const sx = tile.dimensions.width / 100;
      const sy = tile.dimensions.height / 100;
      const sz = tile.dimensions.thickness / 100;
      if (rb) {
        const tr = rb.translation();
        const rot = rb.rotation();
        _pos.set(tr.x, tr.y, tr.z);
        _quat.set(rot.x, rot.y, rot.z, rot.w).normalize();
      } else {
        const p = poses[i];
        _pos.set(p.position[0], p.position[1], p.position[2]);
        _euler.set(0, tile.yaw, 0);
        _quat.setFromEuler(_euler);
      }
      _scale.set(sx, sy, sz);
      _mat.compose(_pos, _quat, _scale);
      mesh.setMatrixAt(i, _mat);
      saved.push({
        pos: _pos.clone(),
        quat: _quat.clone(),
        scale: _scale.clone(),
      });
    }
    mesh.instanceMatrix.needsUpdate = true;
    savedEndTransformsRef.current = saved;
  }, [meshRef, tiles, poses, savedEndTransformsRef]);

  const applyImpulseToIndex = useCallback(
    (idx: number) => {
      const rb = bodyRefs.current[idx];
      const tile = tiles[idx];
      const p = poses[idx];
      if (!rb || !tile || !p) return;
      const { impulse, point } = computePushImpulse(
        p.position,
        p.forward,
        tile.dimensions,
        physics.gravityScale
      );
      rb.recomputeMassPropertiesFromColliders();
      rb.wakeUp();
      rb.applyImpulseAtPoint(
        { x: impulse[0], y: impulse[1], z: impulse[2] },
        { x: point[0], y: point[1], z: point[2] },
        true
      );
    },
    [tiles, poses, physics.gravityScale]
  );

  // Trigger initial pushes once rigid bodies and their colliders are mounted
  useFrame((_, rawDelta) => {
    // Wait until all RigidBody refs and attached CuboidColliders exist
    if (tiles.length === 0) return;
    if (!initializedRef.current) {
      let readyCount = 0;
      for (let i = 0; i < tiles.length; i++) {
        const rb = bodyRefs.current[i];
        if (rb && rb.numColliders() > 0) readyCount++;
      }
      if (readyCount < tiles.length) {
        invalidate();
        return;
      }
      initializedRef.current = true;
      configureRapierWorld(world as unknown as Parameters<typeof configureRapierWorld>[0]);
      for (let i = 0; i < tiles.length; i++) {
        bodyRefs.current[i]?.recomputeMassPropertiesFromColliders();
      }

      if (manualPushTileId) {
        const idx = tiles.findIndex((t) => t.id === manualPushTileId);
        if (idx >= 0) {
          applyImpulseToIndex(idx);
          dominoAudio.playPush();
        }
        lastManualNonceRef.current = manualPushNonce;
      } else {
        for (const sIdx of starterIndices) {
          applyImpulseToIndex(sIdx);
        }
        dominoAudio.playPush();
        lastPlayCmdRef.current = playCommandId;
      }
    } else if (manualPushTileId && manualPushNonce !== lastManualNonceRef.current) {
      lastManualNonceRef.current = manualPushNonce;
      const idx = tiles.findIndex((t) => t.id === manualPushTileId);
      if (idx >= 0) {
        applyImpulseToIndex(idx);
        dominoAudio.playPush();
      }
    }

    if (status !== 'playing' || hiddenRef.current) {
      return;
    }

    let newlyFallenThisFrame = 0;
    let avgImpactX = 0;
    let avgImpactZ = 0;
    let finishedNow = false;

    clockRef.current.tick(rawDelta, speed, (dt) => {
      if (finishedNow) return;
      step(dt);
      simSecRef.current += dt;

      let moving = false;
      for (let i = 0; i < tiles.length; i++) {
        const rb = bodyRefs.current[i];
        if (!rb) continue;

        const tile = tiles[i];
        if (!fallenSetRef.current.has(tile.id)) {
          const r = rb.rotation();
          const len = Math.hypot(r.x, r.y, r.z, r.w) || 1;
          if (isTileFallen({ x: r.x / len, z: r.z / len })) {
            fallenSetRef.current.add(tile.id);
            fallOrderRef.current.set(tile.id, fallOrderRef.current.size);
            newlyFallenThisFrame++;
            const tr = rb.translation();
            avgImpactX += tr.x;
            avgImpactZ += tr.z;
          }
        }

        const lv = rb.linvel();
        const av = rb.angvel();
        if (
          Math.hypot(lv.x, lv.y, lv.z) > PHYSICS_CONFIG.quietLinearSpeed ||
          Math.hypot(av.x, av.y, av.z) > PHYSICS_CONFIG.quietAngularSpeed
        ) {
          moving = true;
        }
      }

      if (simSecRef.current >= PHYSICS_CONFIG.minPlaySecBeforeQuiet) {
        quietSecRef.current = moving ? 0 : quietSecRef.current + dt;
      }

      if (
        quietSecRef.current >= PHYSICS_CONFIG.quietWindowSec ||
        simSecRef.current >= PHYSICS_CONFIG.maxSimDurationSec
      ) {
        finishedNow = true;
      }
    });

    if (newlyFallenThisFrame > 0) {
      dominoAudio.playClack(Math.min(1, 0.45 + newlyFallenThisFrame * 0.12));
      if (!impactTargetRef.current) {
        impactTargetRef.current = new THREE.Vector3();
      }
      impactTargetRef.current.set(
        avgImpactX / newlyFallenThisFrame,
        0.02,
        avgImpactZ / newlyFallenThisFrame
      );
    }

    syncBodiesToMesh();
    invalidate();

    // Emit UI telemetry at ~8 Hz (or immediately on finish)
    const now = performance.now();
    if (finishedNow || now - lastUiEmitRef.current >= 120) {
      lastUiEmitRef.current = now;
      const fallenCount = fallenSetRef.current.size;
      const total = tiles.length;
      let firstStallIndex: number | null = null;
      if (finishedNow && fallenCount < total) {
        for (let i = 0; i < tiles.length; i++) {
          if (!fallenSetRef.current.has(tiles[i].id)) {
            firstStallIndex = i;
            break;
          }
        }
      }
      onMetrics?.({
        fallen: fallenCount,
        total,
        elapsedSec: Number(simSecRef.current.toFixed(2)),
        percent: total > 0 ? Math.round((fallenCount / total) * 100) : 0,
        startsCount: paths.length,
        firstStallIndex,
      });
    }

    if (finishedNow) {
      onStatusChange?.('finished');
    }
  });

  return (
    <>
      {/* Fixed studio floor collider (top surface exactly at y = 0) */}
      <RigidBody type="fixed" colliders={false} position={[0, -0.05, 0]}>
        <CuboidCollider
          args={[6, 0.05, 6]}
          friction={PHYSICS_CONFIG.floorFriction}
          restitution={PHYSICS_CONFIG.floorRestitution}
        />
      </RigidBody>

      {/* Explicit dynamic rigid body + cuboid collider per tile (no auto-colliders, no duplicate meshes) */}
      {tiles.map((tile, i) => {
        const p = poses[i];
        return (
          <RigidBody
            key={tile.id}
            ref={(el) => {
              bodyRefs.current[i] = el;
            }}
            type="dynamic"
            colliders={false}
            position={p.position}
            rotation={p.rotation}
            linearDamping={PHYSICS_CONFIG.linearDamping}
            angularDamping={PHYSICS_CONFIG.angularDamping}
            ccd
            canSleep
          >
            <CuboidCollider
              args={p.halfExtents}
              density={PHYSICS_CONFIG.dominoDensity}
              friction={physics.friction}
              restitution={PHYSICS_CONFIG.dominoRestitution}
            />
          </RigidBody>
        );
      })}
    </>
  );
}

function SceneInner({
  paths,
  status,
  speed,
  cameraMode = 'isometric',
  physics = { gravityScale: 1, friction: PHYSICS_CONFIG.defaultFriction },
  reducedMotion = false,
  showGrid = false,
  backgroundColor = '#f5f5f5',
  cameraPreset = 'studio',
  interactiveCamera = true,
  orbitEnabled = true,
  selectedTileId,
  selectedPathId,
  previewTiles = [],
  stallTileIndex = null,
  colorWaveTrigger = 0,
  playCommandId = 0,
  resetCommandId = 0,
  manualPushTileId = null,
  manualPushNonce = 0,
  cameraAction = null,
  onStatusChange,
  onMetrics,
  onTileClick,
  onFloorPointerDown,
  onFloorPointerMove,
  onFloorPointerUp,
  onCameraUserInteract,
  onSceneReady,
  onStarterScreenPos,
}: DominoSimCanvasProps) {
  const { camera, size: viewportSize, invalidate } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const previewMeshRef = useRef<THREE.InstancedMesh | null>(null);

  const tiles = useMemo(() => paths.flatMap((p) => p.tiles), [paths]);
  const bounds = useMemo(() => computeBoundsMetres(tiles), [tiles]);

  const geometry = useMemo(() => getSharedUnitDominoGeometry(), []);
  const material = useMemo(() => createDominoMaterial(), []);
  const previewMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.5,
        metalness: 0.02,
        transparent: true,
        opacity: 0.58,
      }),
    []
  );

  useEffect(() => {
    return () => {
      material.dispose();
      previewMaterial.dispose();
    };
  }, [material, previewMaterial]);

  const savedEndTransformsRef = useRef<SavedTransform[]>([]);
  const fallOrderRef = useRef<Map<string, number>>(new Map());
  const impactTargetRef = useRef<THREE.Vector3 | null>(null);

  // Color wave sweep state
  const prevColorsRef = useRef<string[]>([]);
  const waveStartRef = useRef<number | null>(null);
  const lastWaveTriggerRef = useRef(colorWaveTrigger);

  // Camera animation state
  const camGoalPosRef = useRef<THREE.Vector3 | null>(null);
  const camGoalTargetRef = useRef<THREE.Vector3 | null>(null);
  const camUserInterruptedRef = useRef(false);
  const sceneReadyFiredRef = useRef(false);

  // Reset interpolation state
  const resetStartMsRef = useRef<number | null>(null);
  const pendingReplayAfterResetRef = useRef(false);
  const lastPlayCmdForReplayRef = useRef(playCommandId);

  // Detect replay request (resetCommandId + playCommandId incremented together)
  useEffect(() => {
    if (status === 'resetting') {
      resetStartMsRef.current = performance.now();
      if (playCommandId !== lastPlayCmdForReplayRef.current) {
        pendingReplayAfterResetRef.current = true;
        lastPlayCmdForReplayRef.current = playCommandId;
      } else {
        pendingReplayAfterResetRef.current = false;
      }
      invalidate();
    } else if (status === 'playing') {
      lastPlayCmdForReplayRef.current = playCommandId;
      camUserInterruptedRef.current = false;
      impactTargetRef.current = null;
      invalidate();
    }
  }, [status, resetCommandId, playCommandId, invalidate]);

  // Write pristine edit transforms + colours whenever tiles or selection change in idle
  const writeEditTransforms = useCallback(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const p = tilePose(tile, tile.dimensions);
      _pos.set(p.position[0], p.position[1], p.position[2]);
      _euler.set(0, tile.yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(
        tile.dimensions.width / 100,
        tile.dimensions.height / 100,
        tile.dimensions.thickness / 100
      );
      _mat.compose(_pos, _quat, _scale);
      mesh.setMatrixAt(i, _mat);

      _color.set(tile.color);
      if (selectedTileId === tile.id) {
        _color.lerp(new THREE.Color('#151515'), 0.22);
      } else if (selectedPathId === tile.pathId) {
        _color.offsetHSL(0, 0.04, 0.04);
      }
      mesh.setColorAt(i, _color);
    }
    mesh.count = tiles.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    invalidate();
  }, [tiles, selectedTileId, selectedPathId, invalidate]);

  // Trigger palette wave animation when colorWaveTrigger bumps
  useEffect(() => {
    if (colorWaveTrigger !== lastWaveTriggerRef.current) {
      lastWaveTriggerRef.current = colorWaveTrigger;
      if (!reducedMotion && prevColorsRef.current.length === tiles.length) {
        waveStartRef.current = performance.now();
        invalidate();
      } else {
        prevColorsRef.current = tiles.map((t) => t.color);
        writeEditTransforms();
      }
    }
  }, [colorWaveTrigger, reducedMotion, tiles, writeEditTransforms, invalidate]);

  useEffect(() => {
    if (status === 'idle') {
      if (waveStartRef.current === null) {
        writeEditTransforms();
        prevColorsRef.current = tiles.map((t) => t.color);
      }
    }
  }, [status, tiles, writeEditTransforms]);

  // Write ghost preview mesh instances
  useEffect(() => {
    const pMesh = previewMeshRef.current;
    if (!pMesh) return;
    for (let i = 0; i < previewTiles.length; i++) {
      const pt = previewTiles[i];
      _pos.set(pt.x / 100, pt.height / 200, pt.z / 100);
      _euler.set(0, pt.yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(pt.width / 100, pt.height / 100, pt.thickness / 100);
      _mat.compose(_pos, _quat, _scale);
      pMesh.setMatrixAt(i, _mat);
      _color.set(pt.invalid ? '#ef4444' : pt.color);
      pMesh.setColorAt(i, _color);
    }
    pMesh.count = previewTiles.length;
    pMesh.instanceMatrix.needsUpdate = true;
    if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [previewTiles, invalidate]);

  // Position camera cleanly on initial mount, camera swap (Perspective <-> Ortho), or layout changes
  const lastLayoutKeyRef = useRef('');
  const lastCameraUuidRef = useRef('');
  useEffect(() => {
    const aspect = viewportSize.width / Math.max(1, viewportSize.height);
    const placement = computeCameraPlacement(bounds, cameraMode, cameraPreset, aspect);
    const layoutKey = `${cameraPreset}-${cameraMode}-${paths.map((p) => p.id).join(',')}`;
    const cameraSwapped = camera.uuid !== lastCameraUuidRef.current;

    if (!lastLayoutKeyRef.current || cameraSwapped) {
      camera.position.copy(placement.position);
      camera.lookAt(placement.target);
      camera.updateMatrixWorld();
      if (controlsRef.current) {
        controlsRef.current.target.copy(placement.target);
        controlsRef.current.update();
      }
      lastLayoutKeyRef.current = layoutKey;
      lastCameraUuidRef.current = camera.uuid;
      camGoalPosRef.current = null;
      camGoalTargetRef.current = null;
      invalidate();
    } else if (layoutKey !== lastLayoutKeyRef.current) {
      lastLayoutKeyRef.current = layoutKey;
      if (reducedMotion) {
        camera.position.copy(placement.position);
        if (controlsRef.current) {
          controlsRef.current.target.copy(placement.target);
          controlsRef.current.update();
        }
        camGoalPosRef.current = null;
        camGoalTargetRef.current = null;
      } else {
        camGoalPosRef.current = placement.position;
        camGoalTargetRef.current = placement.target;
      }
      invalidate();
    }
  }, [bounds, cameraMode, cameraPreset, paths, viewportSize.width, viewportSize.height, camera, reducedMotion, invalidate]);

  // Handle explicit zoom/fit camera actions
  const lastCamActionNonceRef = useRef(0);
  useEffect(() => {
    if (!cameraAction || cameraAction.nonce === lastCamActionNonceRef.current) return;
    lastCamActionNonceRef.current = cameraAction.nonce;
    const ctrl = controlsRef.current;
    const target = ctrl ? ctrl.target.clone() : new THREE.Vector3(bounds.centerX, 0.015, bounds.centerZ);

    if (camera instanceof THREE.OrthographicCamera) {
      if (cameraAction.type === 'fit') {
        const aspect = viewportSize.width / Math.max(1, viewportSize.height);
        const span = Math.max(bounds.width / Math.max(0.6, aspect), bounds.depth) * 1.32;
        camera.zoom = Math.max(120, Math.min(2400, viewportSize.height / Math.max(0.25, span)));
        camera.position.set(bounds.centerX, 1.8, bounds.centerZ + 0.0005);
        camera.updateProjectionMatrix();
        if (ctrl) {
          ctrl.target.set(bounds.centerX, 0, bounds.centerZ);
          ctrl.update();
        }
      } else {
        const factor = cameraAction.type === 'zoomIn' ? 1.25 : 0.8;
        camera.zoom = Math.max(120, Math.min(3200, camera.zoom * factor));
        camera.updateProjectionMatrix();
      }
      invalidate();
      return;
    }

    if (cameraAction.type === 'fit') {
      const aspect = viewportSize.width / Math.max(1, viewportSize.height);
      const placement = computeCameraPlacement(bounds, cameraMode, cameraPreset, aspect);
      if (reducedMotion) {
        camera.position.copy(placement.position);
        if (ctrl) {
          ctrl.target.copy(placement.target);
          ctrl.update();
        }
      } else {
        camGoalPosRef.current = placement.position;
        camGoalTargetRef.current = placement.target;
      }
      invalidate();
      return;
    }

    const offset = camera.position.clone().sub(target);
    const factor = cameraAction.type === 'zoomIn' ? 0.78 : 1.28;
    const nextLen = Math.max(0.18, Math.min(2.6, offset.length() * factor));
    offset.setLength(nextLen);
    const nextPos = target.clone().add(offset);
    if (reducedMotion) {
      camera.position.copy(nextPos);
      ctrl?.update();
    } else {
      camGoalPosRef.current = nextPos;
      camGoalTargetRef.current = target;
    }
    invalidate();
  }, [cameraAction, bounds, cameraMode, cameraPreset, viewportSize.width, viewportSize.height, camera, reducedMotion, invalidate]);

  // Project starter tile screen position for Hero hand-drawn arrow
  const projectStarter = useCallback(() => {
    if (!onStarterScreenPos) return;
    const starter = paths[0]?.tiles[0];
    if (!starter) {
      onStarterScreenPos(null);
      return;
    }
    const p = tilePose(starter, starter.dimensions);
    _proj.set(p.position[0], p.position[1] + starter.dimensions.height / 200, p.position[2]);
    _proj.project(camera);
    const x = ((_proj.x + 1) / 2) * viewportSize.width;
    const y = ((-_proj.y + 1) / 2) * viewportSize.height;
    onStarterScreenPos({ x, y });
  }, [onStarterScreenPos, paths, camera, viewportSize.width, viewportSize.height]);

  // Main render-loop for staggered reset, palette wave, camera transitions, cinematic follow
  useFrame((_, delta) => {
    if (!sceneReadyFiredRef.current && tiles.length > 0) {
      sceneReadyFiredRef.current = true;
      projectStarter();
      onSceneReady?.();
    }

    // 1. Staggered reverse reset interpolation (physics is off)
    if (status === 'resetting' && meshRef.current) {
      const elapsedMs = performance.now() - (resetStartMsRef.current ?? performance.now());
      const total = tiles.length;
      const saved = savedEndTransformsRef.current;
      let allDone = true;

      for (let i = 0; i < total; i++) {
        const tile = tiles[i];
        const p = tilePose(tile, tile.dimensions);
        const targetPos = new THREE.Vector3(p.position[0], p.position[1], p.position[2]);
        _euler.set(0, tile.yaw, 0);
        const targetQuat = new THREE.Quaternion().setFromEuler(_euler);
        const targetScale = new THREE.Vector3(
          tile.dimensions.width / 100,
          tile.dimensions.height / 100,
          tile.dimensions.thickness / 100
        );

        const orderIdx = fallOrderRef.current.get(tile.id) ?? i;
        const progress = computeResetProgress(orderIdx, total, elapsedMs, reducedMotion);
        if (progress < 1) allDone = false;

        const from = saved[i];
        if (from && progress < 1) {
          _pos.copy(from.pos).lerp(targetPos, progress);
          _quat.copy(from.quat).slerp(targetQuat, progress);
        } else {
          _pos.copy(targetPos);
          _quat.copy(targetQuat);
        }
        _mat.compose(_pos, _quat, targetScale);
        meshRef.current.setMatrixAt(i, _mat);
      }

      meshRef.current.instanceMatrix.needsUpdate = true;
      invalidate();

      if (allDone) {
        writeEditTransforms();
        onMetrics?.({
          fallen: 0,
          total,
          elapsedSec: 0,
          percent: 0,
          startsCount: paths.length,
          firstStallIndex: null,
        });
        if (pendingReplayAfterResetRef.current) {
          pendingReplayAfterResetRef.current = false;
          onStatusChange?.('playing');
        } else {
          onStatusChange?.('idle');
        }
      }
    }

    // 2. Palette colour wave sweep (500-900ms)
    if (waveStartRef.current !== null && meshRef.current) {
      const elapsed = performance.now() - waveStartRef.current;
      const totalDuration = 720;
      const mesh = meshRef.current;
      let done = true;
      const oldHexes = prevColorsRef.current;

      for (let i = 0; i < tiles.length; i++) {
        const delay = (i / Math.max(1, tiles.length - 1)) * 460;
        const t = Math.min(1, Math.max(0, (elapsed - delay) / 260));
        if (t < 1) done = false;
        const fromHex = oldHexes[i] ?? tiles[i].color;
        _color.set(fromHex).lerp(new THREE.Color(tiles[i].color), t * t * (3 - 2 * t));
        mesh.setColorAt(i, _color);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      invalidate();

      if (done || elapsed >= totalDuration + 50) {
        waveStartRef.current = null;
        prevColorsRef.current = tiles.map((t) => t.color);
      }
    }

    // 3. Smooth camera transition
    if (camGoalPosRef.current && camGoalTargetRef.current && controlsRef.current) {
      const alpha = 1 - Math.exp(-delta * 6.5);
      camera.position.lerp(camGoalPosRef.current, alpha);
      controlsRef.current.target.lerp(camGoalTargetRef.current, alpha);
      controlsRef.current.update();
      projectStarter();
      invalidate();

      if (
        camera.position.distanceTo(camGoalPosRef.current) < 0.002 &&
        controlsRef.current.target.distanceTo(camGoalTargetRef.current) < 0.002
      ) {
        camera.position.copy(camGoalPosRef.current);
        controlsRef.current.target.copy(camGoalTargetRef.current);
        controlsRef.current.update();
        camGoalPosRef.current = null;
        camGoalTargetRef.current = null;
        projectStarter();
      }
    }

    // 4. Cinematic camera follow during playback (damped, cancelled on user orbit, fits simultaneous branches)
    if (
      cameraMode === 'cinematic' &&
      status === 'playing' &&
      !reducedMotion &&
      !camUserInterruptedRef.current &&
      controlsRef.current
    ) {
      const followTarget =
        paths.length > 1
          ? new THREE.Vector3(bounds.centerX, 0.02, bounds.centerZ)
          : impactTargetRef.current;
      if (followTarget) {
        const damp = 1 - Math.exp(-delta * 3.2);
        controlsRef.current.target.lerp(followTarget, damp);
        const desiredDist = paths.length > 1 ? Math.max(0.45, bounds.radius * 2.1) : 0.34;
        const desiredPos = new THREE.Vector3(
          followTarget.x + desiredDist * 0.45,
          Math.max(0.16, desiredDist * 0.62),
          followTarget.z + desiredDist * 0.72
        );
        camera.position.lerp(desiredPos, damp * 0.75);
        controlsRef.current.update();
        invalidate();
      }
    }
  });

  const handleInstanceClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.instanceId === undefined) return;
    const tile = tiles[e.instanceId];
    if (!tile) return;
    e.stopPropagation();
    onTileClick?.(tile, e);
  };

  const handleFloorEvent = (
    cb?: (pt: [number, number], e: ThreeEvent<PointerEvent>) => void
  ) => {
    if (!cb) return undefined;
    return (e: ThreeEvent<PointerEvent>) => {
      cb([e.point.x * 100, e.point.z * 100], e);
    };
  };

  const physicsActive = status === 'playing' || status === 'paused' || status === 'finished';

  // Stall marker position (for Spacing Demo)
  const stallPos = useMemo(() => {
    if (stallTileIndex === null || stallTileIndex < 0 || stallTileIndex >= tiles.length) {
      return null;
    }
    const t = tiles[stallTileIndex];
    const p = tilePose(t, t.dimensions);
    return [p.position[0], t.dimensions.height / 100 + 0.014, p.position[2]] as [number, number, number];
  }, [stallTileIndex, tiles]);

  const orthoZoom = useMemo(() => {
    const aspect = viewportSize.width / Math.max(1, viewportSize.height);
    const span = Math.max(bounds.width / Math.max(0.6, aspect), bounds.depth) * 1.38;
    return Math.max(180, Math.min(2200, viewportSize.height / Math.max(0.25, span)));
  }, [bounds.width, bounds.depth, viewportSize.width, viewportSize.height]);

  return (
    <>
      {cameraMode === 'top' ? (
        <OrthographicCamera
          makeDefault
          position={[bounds.centerX, 1.8, bounds.centerZ + 0.0005]}
          zoom={orthoZoom}
          near={0.05}
          far={12}
        />
      ) : (
        <PerspectiveCamera
          makeDefault
          fov={36}
          near={0.02}
          far={15}
        />
      )}

      <StudioLighting
        sceneRadius={bounds.radius}
        center={[bounds.centerX, bounds.centerZ]}
        backgroundColor={backgroundColor}
        showGrid={showGrid}
      />

      {/* Interactive invisible floor raycast catcher for Playground drawing tools */}
      {(onFloorPointerDown || onFloorPointerMove || onFloorPointerUp) && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.0002, 0]}
          onPointerDown={handleFloorEvent(onFloorPointerDown)}
          onPointerMove={handleFloorEvent(onFloorPointerMove)}
          onPointerUp={handleFloorEvent(onFloorPointerUp)}
        >
          <planeGeometry args={[12, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Single Instanced Bevelled Domino Mesh (one draw call) */}
      <instancedMesh
        key={`domino-mesh-${Math.max(1, tiles.length)}`}
        ref={meshRef}
        args={[geometry, material, Math.max(1, tiles.length)]}
        castShadow
        receiveShadow
        frustumCulled={false}
        onClick={handleInstanceClick}
      />

      {/* Translucent Preview Instanced Mesh (for Draw / Line / Shapes) */}
      {previewTiles.length > 0 && (
        <instancedMesh
          key={`preview-mesh-${previewTiles.length}`}
          ref={previewMeshRef}
          args={[geometry, previewMaterial, previewTiles.length]}
          frustumCulled={false}
        />
      )}

      {/* Optional stall indicator dot above the first standing domino */}
      {stallPos && (
        <mesh position={stallPos}>
          <sphereGeometry args={[0.006, 16, 16]} />
          <meshStandardMaterial color="#e04848" roughness={0.35} />
        </mesh>
      )}

      {/* Rapier physics mounted strictly during active playback / pause / finished */}
      {physicsActive && tiles.length > 0 && (
        <Physics
          paused
          colliders={false}
          timeStep={PHYSICS_CONFIG.fixedDt}
          interpolate={false}
          lengthUnit={PHYSICS_CONFIG.lengthUnit}
          numSolverIterations={PHYSICS_CONFIG.numSolverIterations}
          numInternalPgsIterations={PHYSICS_CONFIG.numInternalPgsIterations}
          allowedLinearError={PHYSICS_CONFIG.normalizedAllowedLinearError}
          predictionDistance={PHYSICS_CONFIG.normalizedPredictionDistance}
          gravity={[0, PHYSICS_CONFIG.baseGravity * physics.gravityScale, 0]}
        >
          <RapierSimulationLayer
            paths={paths}
            tiles={tiles}
            meshRef={meshRef}
            status={status}
            speed={speed}
            physics={physics}
            manualPushTileId={manualPushTileId}
            manualPushNonce={manualPushNonce}
            playCommandId={playCommandId}
            savedEndTransformsRef={savedEndTransformsRef}
            fallOrderRef={fallOrderRef}
            impactTargetRef={impactTargetRef}
            onStatusChange={onStatusChange}
            onMetrics={onMetrics}
          />
        </Physics>
      )}

      {interactiveCamera && (
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enabled={orbitEnabled}
          enableDamping={!reducedMotion}
          dampingFactor={0.08}
          enableRotate={orbitEnabled && cameraMode !== 'top'}
          enablePan={orbitEnabled && cameraPreset !== 'hero'}
          enableZoom={orbitEnabled && cameraPreset !== 'hero'}
          minDistance={0.18}
          maxDistance={2.8}
          maxPolarAngle={Math.PI * 0.485}
          onStart={() => {
            camUserInterruptedRef.current = true;
            camGoalPosRef.current = null;
            camGoalTargetRef.current = null;
            onCameraUserInteract?.();
          }}
          onChange={() => {
            projectStarter();
            invalidate();
          }}
        />
      )}
    </>
  );
}

export function DominoSimCanvas(props: DominoSimCanvasProps) {
  const [webglOk, setWebglOk] = useState(true);
  const [waveRunning, setWaveRunning] = useState(false);

  useEffect(() => {
    setWebglOk(isWebGLAvailable());
  }, []);

  useEffect(() => {
    if (!props.colorWaveTrigger || props.reducedMotion) return;
    setWaveRunning(true);
    const id = window.setTimeout(() => setWaveRunning(false), 820);
    return () => window.clearTimeout(id);
  }, [props.colorWaveTrigger, props.reducedMotion]);

  const allTiles = useMemo(() => props.paths.flatMap((p) => p.tiles), [props.paths]);

  if (!webglOk) {
    return <PlanViewSvg tiles={allTiles} ariaLabel="Domino arrangement plan view" />;
  }

  const isContinuous =
    props.status === 'playing' || props.status === 'resetting' || waveRunning;

  return (
    <WebGLErrorBoundary tiles={allTiles}>
      <Canvas
        shadows="percentage"
        dpr={[1, 1.5]}
        frameloop={isContinuous ? 'always' : 'demand'}
        camera={{ fov: 36, near: 0.02, far: 15, position: [0.3, 0.5, 0.5] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
        }}
        style={{ width: '100%', height: '100%', display: 'block', touchAction: props.orbitEnabled === false ? 'none' : 'pan-y' }}
      >
        <SceneInner {...props} />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
