import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { generate, presets, size } from '../helpers/presets.mjs';

const outDir = resolve(process.cwd(), 'public/thumbnails');
mkdirSync(outDir, { recursive: true });

// Build serialized preset payload from helpers/presets.mjs
const payload = presets.map((p) => ({
  slug: p.slug,
  name: p.name,
  tiles: generate(p.slug).flat(),
  size,
}));

const threeBuildDir = resolve(process.cwd(), 'node_modules/three/build');

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const page = await browser.newPage({ viewport: { width: 960, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (err) => console.error('PAGEERROR:', err));
page.on('console', (msg) => {
  if (msg.type() === 'error') console.error('CONSOLE ERROR:', msg.text());
});

// Serve any three/build/*.js file directly via route interception so zero network is needed
await page.route('https://local.render/*.js', async (route) => {
  const { readFileSync } = await import('node:fs');
  const url = new URL(route.request().url());
  const fileName = url.pathname.replace(/^\//, '');
  await route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: readFileSync(resolve(threeBuildDir, fileName), 'utf-8'),
  });
});

await page.route('https://local.render/index.html', async (route) => {
  await route.fulfill({
    status: 200,
    contentType: 'text/html',
    body: `<!doctype html>
<html>
<head><meta charset="utf-8"><style>html,body{margin:0;background:#f5f5f5;overflow:hidden;width:960px;height:720px;}</style></head>
<body>
<canvas id="c" width="960" height="720"></canvas>
<script type="module">
import * as THREE from 'https://local.render/three.module.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(960, 720, false);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.03;

function createUnitBevelledDomino() {
  const w = 1.0, h = 1.0, cornerRadius = 0.085, bevelThickness = 0.095, bevelSize = 0.045;
  const innerW = w - bevelSize * 2, innerH = h - bevelSize * 2;
  const r = Math.min(cornerRadius, innerW * 0.4, innerH * 0.4);
  const hw = innerW / 2, hh = innerH / 2;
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

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0 - bevelThickness * 2,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments: 4,
  });
  geom.center();
  geom.computeBoundingBox();
  const sz = new THREE.Vector3();
  geom.boundingBox.getSize(sz);
  geom.scale(1 / sz.x, 1 / sz.y, 1 / sz.z);
  geom.computeVertexNormals();
  return geom;
}

const unitGeo = createUnitBevelledDomino();
const dominoMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.56,
  metalness: 0.02,
});

window.renderPreset = (item) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f5f5f5');

  const tiles = item.tiles;
  const s = item.size;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const t of tiles) {
    const xm = t.x / 100, zm = t.z / 100;
    if (xm < minX) minX = xm;
    if (xm > maxX) maxX = xm;
    if (zm < minZ) minZ = zm;
    if (zm > maxZ) maxZ = zm;
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const bw = Math.max(0.18, maxX - minX + 0.06);
  const bd = Math.max(0.18, maxZ - minZ + 0.06);
  const radius = Math.hypot(bw / 2, bd / 2);

  // Studio lighting matching StudioLighting.tsx
  const hemi = new THREE.HemisphereLight('#ffffff', '#e4e4ea', 1.0);
  scene.add(hemi);

  const shadowExtent = Math.max(0.45, radius * 1.55);
  const key = new THREE.DirectionalLight('#fffcf7', 1.44);
  key.position.set(cx - shadowExtent * 1.25, shadowExtent * 3.15, cz + shadowExtent * 0.95);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.08;
  key.shadow.camera.far = shadowExtent * 8.5;
  key.shadow.camera.left = -shadowExtent;
  key.shadow.camera.right = shadowExtent;
  key.shadow.camera.top = shadowExtent;
  key.shadow.camera.bottom = -shadowExtent;
  key.shadow.bias = -0.00022;
  key.shadow.normalBias = 0.003;
  key.shadow.radius = 5.5;
  scene.add(key);

  const rim = new THREE.DirectionalLight('#edf2fc', 0.56);
  rim.position.set(cx + shadowExtent * 1.65, shadowExtent * 1.35, cz - shadowExtent * 1.2);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.ShadowMaterial({ transparent: true, opacity: 0.145, color: '#171923' })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz);
  floor.receiveShadow = true;
  scene.add(floor);

  const mesh = new THREE.InstancedMesh(unitGeo, dominoMat, tiles.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3(s.width / 100, s.height / 100, s.thickness / 100);
  const col = new THREE.Color();

  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    pos.set(t.x / 100, s.height / 200, t.z / 100);
    euler.set(0, t.yaw, 0);
    quat.setFromEuler(euler);
    mat.compose(pos, quat, scale);
    mesh.setMatrixAt(i, mat);
    col.set(t.color);
    mesh.setColorAt(i, col);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);

  // Auto-fit camera cleanly in NDC space with balanced 14% breathing room
  const camera = new THREE.PerspectiveCamera(34, 960 / 720, 0.02, 15);
  const viewDir = new THREE.Vector3(0.22, 0.78, 0.78).normalize();
  const target = new THREE.Vector3(cx, s.height / 260, cz);
  let dist = Math.max(0.42, radius * 2.2);

  // Iteratively refine distance and optical center so projected tiles fit [-0.82, 0.82]
  for (let pass = 0; pass < 4; pass++) {
    camera.position.copy(target).addScaledVector(viewDir, dist);
    camera.lookAt(target);
    camera.updateMatrixWorld(true);
    let minNdcX = Infinity, maxNdcX = -Infinity, minNdcY = Infinity, maxNdcY = -Infinity;
    const p = new THREE.Vector3();
    for (const t of tiles) {
      for (const yOff of [0, s.height / 100]) {
        p.set(t.x / 100, yOff, t.z / 100).project(camera);
        if (p.x < minNdcX) minNdcX = p.x;
        if (p.x > maxNdcX) maxNdcX = p.x;
        if (p.y < minNdcY) minNdcY = p.y;
        if (p.y > maxNdcY) maxNdcY = p.y;
      }
    }
    const spanX = maxNdcX - minNdcX;
    const spanY = maxNdcY - minNdcY;
    const maxSpan = Math.max(spanX, spanY);
    if (maxSpan > 0.01) {
      dist *= maxSpan / 1.56;
    }
  }
  camera.position.copy(target).addScaledVector(viewDir, dist);
  camera.lookAt(target);

  renderer.render(scene, camera);
};
window.__ready = true;
</script>
</body>
</html>`,
  });
});

await page.goto('https://local.render/index.html');
await page.waitForFunction(() => window.__ready === true);

for (const item of payload) {
  await page.evaluate((p) => window.renderPreset(p), item);
  const outPath = resolve(outDir, `${item.slug}.png`);
  await page.screenshot({ path: outPath });
  console.log('Generated thumbnail:', item.slug);
}

await browser.close();
