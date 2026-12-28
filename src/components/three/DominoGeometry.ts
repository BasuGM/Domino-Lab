import * as THREE from 'three';

/**
 * Create a tactile, softly bevelled unit domino geometry (1 x 1 x 1 bounding box, centered at origin).
 * Scaling an instance by (width_m, height_m, thickness_m) yields a physically accurate matte tile
 * with smooth rounded edges that catch soft studio highlights without harsh specular edges.
 */
export function createUnitBevelledDominoGeometry(): THREE.BufferGeometry {
  // Build rounded rectangle in XY (1 x 1) and extrude along Z with subtle front/back bevels,
  // then normalize exact bounds to [-0.5, 0.5] on all 3 axes so physics cuboid and visual mesh align 1:1.
  const w = 1.0;
  const h = 1.0;
  const cornerRadius = 0.085;
  const bevelThickness = 0.095;
  const bevelSize = 0.045;
  const innerW = w - bevelSize * 2;
  const innerH = h - bevelSize * 2;
  const r = Math.min(cornerRadius, innerW * 0.4, innerH * 0.4);
  const hw = innerW / 2;
  const hh = innerH / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const depth = 1.0 - bevelThickness * 2;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments: 4,
  });

  geom.center();
  geom.computeBoundingBox();
  if (geom.boundingBox) {
    const size = new THREE.Vector3();
    geom.boundingBox.getSize(size);
    geom.scale(
      size.x > 0 ? 1 / size.x : 1,
      size.y > 0 ? 1 / size.y : 1,
      size.z > 0 ? 1 / size.z : 1
    );
  }
  geom.computeVertexNormals();
  return geom;
}

let cachedUnitDominoGeometry: THREE.BufferGeometry | null = null;

export function getSharedUnitDominoGeometry(): THREE.BufferGeometry {
  if (!cachedUnitDominoGeometry) {
    cachedUnitDominoGeometry = createUnitBevelledDominoGeometry();
  }
  return cachedUnitDominoGeometry;
}

/**
 * Tactile satin-matte plastic material for unmarked bevelled dominoes.
 * Uses vertex/instance colours cleanly without blowing out highlights or muddying Monochrome.
 */
export function createDominoMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.56,
    metalness: 0.02,
    envMapIntensity: 0.35,
  });
}
