'use client';

import React, { useMemo } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';

interface StudioLightingProps {
  /** Radius of the arrangement in metres, used to frame shadow frustum tightly for crisp soft shadows */
  sceneRadius?: number;
  center?: [number, number];
  backgroundColor?: string;
  showGrid?: boolean;
}

export function StudioLighting({
  sceneRadius = 0.42,
  center = [0, 0],
  backgroundColor = '#f5f5f5',
  showGrid = false,
}: StudioLightingProps) {
  const shadowExtent = Math.max(0.45, Math.min(1.6, sceneRadius * 1.65));

  const gridHelper = useMemo(() => {
    // Subtle architectural 5cm studio grid on the floor when enabled in Playground
    const grid = new THREE.GridHelper(2.4, 48, 0xd8d8dc, 0xe7e7eb);
    grid.position.set(0, 0.0004, 0);
    const mat = grid.material as THREE.Material;
    mat.transparent = true;
    mat.opacity = 0.52;
    mat.depthWrite = false;
    return grid;
  }, []);

  return (
    <>
      <color attach="background" args={[backgroundColor]} />
      <fog attach="fog" args={[backgroundColor, 2.8, 7.5]} />

      {/* Procedural softbox studio environment for subtle matte bevel catchlights */}
      <Environment resolution={128} frames={1}>
        <Lightformer
          form="rect"
          intensity={1.55}
          color="#fffdf9"
          position={[-2.5, 3.5, 2.5]}
          scale={[5, 5, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.95}
          color="#eef3ff"
          position={[3.2, 2.2, -1.8]}
          scale={[5, 4, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={0.7}
          color="#ffffff"
          position={[0, 5, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={6}
        />
      </Environment>

      {/* Broad diffuse fill so shadows stay clean and airy, never muddy */}
      <hemisphereLight args={['#ffffff', '#e4e4ea', 0.96]} />

      {/* Primary upper-left studio softbox key light with tight PCF shadow map */}
      <directionalLight
        position={[center[0] - shadowExtent * 1.25, shadowExtent * 3.15, center[1] + shadowExtent * 0.95]}
        intensity={1.42}
        color="#fffcf7"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.1}
        shadow-camera-far={shadowExtent * 8.5}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-bias={-0.00022}
        shadow-normalBias={0.003}
        shadow-radius={5.5}
      />

      {/* Cool right-rear rim/fill light to separate bevelled faces & Monochrome edges */}
      <directionalLight
        position={[center[0] + shadowExtent * 1.65, shadowExtent * 1.35, center[1] - shadowExtent * 1.2]}
        intensity={0.54}
        color="#edf2fc"
      />

      {/* Horizonless seamless shadow-catching studio floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[center[0], 0, center[1]]}
        receiveShadow
        name="studio-floor"
      >
        <planeGeometry args={[14, 14]} />
        <shadowMaterial transparent opacity={0.145} color="#171923" depthWrite={false} />
      </mesh>

      {showGrid && <primitive object={gridHelper} />}
    </>
  );
}
