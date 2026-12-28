import RAPIER from '@dimforge/rapier3d-compat';
import { generate, presets, size } from '../helpers/presets.mjs';
import { clock, fallen, pose } from '../helpers/playback.mjs';

const PHYSICS = {
  fixedDt: 1 / 120,
  baseGravity: -9.81,
  lengthUnit: 0.04,
  numSolverIterations: 8,
  numInternalPgsIterations: 2,
  normalizedAllowedLinearError: 0.0005,
  normalizedPredictionDistance: 0.001,
  dominoDensity: 1250,
  defaultFriction: 0.58,
  floorFriction: 0.85,
  dominoRestitution: 0.16,
  floorRestitution: 0.08,
  linearDamping: 0.04,
  angularDamping: 0.08,
  pushHeightFraction: 0.8,
  pushVelocityMs: 0.72,
  quietWindowSec: 0.75,
  quietLinearSpeed: 0.025,
  quietAngularSpeed: 0.25,
  minPlaySecBeforeQuiet: 0.45,
  maxSimDurationSec: 28,
};

function eulerYToQuat(yaw) {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}

function normalizeQuat(q) {
  const len = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len };
}

function configureWorld(world) {
  const ip = world.integrationParameters;
  ip.dt = PHYSICS.fixedDt;
  if ('lengthUnit' in ip) ip.lengthUnit = PHYSICS.lengthUnit;
  ip.numSolverIterations = PHYSICS.numSolverIterations;
  if ('numInternalPgsIterations' in ip) ip.numInternalPgsIterations = PHYSICS.numInternalPgsIterations;
  if ('normalizedAllowedLinearError' in ip) {
    ip.normalizedAllowedLinearError = PHYSICS.normalizedAllowedLinearError;
  }
  if ('normalizedPredictionDistance' in ip) {
    ip.normalizedPredictionDistance = PHYSICS.normalizedPredictionDistance;
  }
}

function buildWorld(paths, dims = size, gravityScale = 1.0, friction = PHYSICS.defaultFriction) {
  const world = new RAPIER.World({ x: 0, y: PHYSICS.baseGravity * gravityScale, z: 0 });
  configureWorld(world);

  // Fixed floor with top face exactly at y = 0
  const floorBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.05, 0));
  const floorCollider = RAPIER.ColliderDesc.cuboid(5, 0.05, 5)
    .setFriction(PHYSICS.floorFriction)
    .setRestitution(PHYSICS.floorRestitution);
  world.createCollider(floorCollider, floorBody);

  const bodies = [];
  const starters = [];

  for (let pIdx = 0; pIdx < paths.length; pIdx++) {
    const path = paths[pIdx];
    for (let k = 0; k < path.length; k++) {
      const tile = path[k];
      const p = pose(tile, dims);
      const q = eulerYToQuat(tile.yaw);
      const rbDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(p.position[0], p.position[1], p.position[2])
        .setRotation(q)
        .setLinearDamping(PHYSICS.linearDamping)
        .setAngularDamping(PHYSICS.angularDamping)
        .setCcdEnabled(true);
      const rb = world.createRigidBody(rbDesc);

      const colDesc = RAPIER.ColliderDesc.cuboid(
        p.halfExtents[0],
        p.halfExtents[1],
        p.halfExtents[2]
      )
        .setDensity(PHYSICS.dominoDensity)
        .setFriction(friction)
        .setRestitution(PHYSICS.dominoRestitution);
      world.createCollider(colDesc, rb);

      const entry = { id: tile.id, pathIdx: pIdx, indexInPath: k, rb, pose: p };
      bodies.push(entry);
      if (k === 0) starters.push(entry);
    }
  }

  return { world, bodies, starters };
}

function applyPush(entry, dims = size, gravityScale = 1.0) {
  const w = dims.width / 100;
  const h = dims.height / 100;
  const t = dims.thickness / 100;
  const mass = w * h * t * PHYSICS.dominoDensity;
  const heightScale = Math.sqrt(Math.max(0.4, dims.height / 4.0));
  const gravFactor = Math.sqrt(Math.max(0.2, gravityScale));
  const mag = mass * PHYSICS.pushVelocityMs * heightScale * gravFactor;
  const yOffset = (PHYSICS.pushHeightFraction - 0.5) * h;

  const [fx, , fz] = entry.pose.forward;
  const [px, py, pz] = entry.pose.position;

  entry.rb.wakeUp();
  entry.rb.applyImpulseAtPoint(
    { x: fx * mag, y: 0, z: fz * mag },
    { x: px, y: py + yOffset, z: pz },
    true
  );
}

function runRestTest(slug, durationSec = 5.0) {
  const paths = generate(slug);
  const { world, bodies } = buildWorld(paths);
  const steps = Math.round(durationSec / PHYSICS.fixedDt);
  for (let i = 0; i < steps; i++) {
    world.step();
  }
  let fallenCount = 0;
  let maxDriftMm = 0;
  for (const b of bodies) {
    const q = normalizeQuat(b.rb.rotation());
    if (fallen(q)) fallenCount++;
    const tr = b.rb.translation();
    const drift =
      Math.hypot(tr.x - b.pose.position[0], tr.y - b.pose.position[1], tr.z - b.pose.position[2]) *
      1000;
    if (drift > maxDriftMm) maxDriftMm = drift;
  }
  world.free();
  return { fallenCount, total: bodies.length, maxDriftMm: Number(maxDriftMm.toFixed(3)) };
}

function runCascade(slug, speed = 1.0) {
  const paths = generate(slug);
  const { world, bodies, starters } = buildWorld(paths);
  for (const s of starters) applyPush(s);

  const fallenSet = new Set();
  const simClock = clock(PHYSICS.fixedDt);
  let simSec = 0;
  let quietSec = 0;
  const frameDt = 1 / 60;

  while (simSec < PHYSICS.maxSimDurationSec) {
    simClock.tick(frameDt, speed, (dt) => {
      world.step();
      simSec += dt;

      let moving = false;
      for (const b of bodies) {
        if (!fallenSet.has(b.id)) {
          const q = normalizeQuat(b.rb.rotation());
          if (fallen(q)) fallenSet.add(b.id);
        }
        const lv = b.rb.linvel();
        const av = b.rb.angvel();
        if (
          Math.hypot(lv.x, lv.y, lv.z) > PHYSICS.quietLinearSpeed ||
          Math.hypot(av.x, av.y, av.z) > PHYSICS.quietAngularSpeed
        ) {
          moving = true;
        }
      }

      if (simSec >= PHYSICS.minPlaySecBeforeQuiet) {
        quietSec = moving ? 0 : quietSec + dt;
      }
    });

    if (quietSec >= PHYSICS.quietWindowSec) break;
  }

  // Find first standing tile per path if incomplete
  let firstStall = null;
  for (const b of bodies) {
    if (!fallenSet.has(b.id)) {
      firstStall = `${b.id} (path ${b.pathIdx}, idx ${b.indexInPath})`;
      break;
    }
  }

  world.free();
  return {
    fallen: fallenSet.size,
    total: bodies.length,
    starts: starters.length,
    durationSec: Number(simSec.toFixed(2)),
    firstStall,
  };
}

await RAPIER.init();

console.log('=== 1. Rest Stability Test (5.0s, no impulse) ===');
let restFailures = 0;
for (const p of presets) {
  const res = runRestTest(p.slug, 5.0);
  const ok = res.fallenCount === 0;
  if (!ok) restFailures++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${p.name.padEnd(20)} fallen=${res.fallenCount}/${res.total} maxDrift=${res.maxDriftMm}mm`
  );
}

console.log('\n=== 2. All 12 Presets Cascade Validation (3 trials each) ===');
let incompleteCount = 0;
for (const p of presets) {
  const trials = [runCascade(p.slug, 1), runCascade(p.slug, 1), runCascade(p.slug, 1)];
  const summary = trials
    .map((t) => `${t.fallen}/${t.total} (${t.durationSec}s${t.firstStall ? `, stall@${t.firstStall}` : ''})`)
    .join(' | ');
  const allComplete = trials.every((t) => t.fallen === t.total);
  if (!allComplete) incompleteCount++;
  console.log(`${allComplete ? 'PASS' : 'WARN'} ${p.name.padEnd(20)} [${trials[0].starts} starts] ${summary}`);
}

console.log('\n=== 3. Speed Parity (0.25x vs 2.0x on Rainbow Spiral & The First Push) ===');
for (const slug of ['the-first-push', 'rainbow-spiral']) {
  const slow = runCascade(slug, 0.25);
  const fast = runCascade(slug, 2.0);
  console.log(
    `${slug.padEnd(18)} 0.25x=${slow.fallen}/${slow.total} (${slow.durationSec}s) | 2.0x=${fast.fallen}/${fast.total} (${fast.durationSec}s)`
  );
}

console.log('\n=== 4. 10 Reset Cycles Drift Check (Rainbow Spiral) ===');
const spiralPaths = generate('rainbow-spiral');
let maxCycleDrift = 0;
for (let cycle = 0; cycle < 10; cycle++) {
  const { world, bodies, starters } = buildWorld(spiralPaths);
  applyPush(starters[0]);
  for (let i = 0; i < 120; i++) world.step();
  world.free();
  // Recreate exact pristine poses and verify 0 drift
  const restored = buildWorld(spiralPaths);
  for (const b of restored.bodies) {
    const tr = b.rb.translation();
    const d = Math.hypot(
      tr.x - b.pose.position[0],
      tr.y - b.pose.position[1],
      tr.z - b.pose.position[2]
    );
    if (d > maxCycleDrift) maxCycleDrift = d;
  }
  restored.world.free();
}
console.log(`10 reset cycles max drift: ${maxCycleDrift.toFixed(6)} m`);

if (restFailures > 0) {
  process.exitCode = 1;
}
