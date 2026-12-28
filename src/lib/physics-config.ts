import type { DominoDimensions } from './domino-types';

/**
 * Centimetre-scale Rapier physics calibration constants.
 * Shared identically by the browser React Three Rapier engine and scripts/validate-physics.mjs.
 */
export const PHYSICS_CONFIG = {
  fixedDt: 1 / 120,
  baseGravity: -9.81,

  // Calibrated for ~4 cm tall, 0.55 cm thick dominoes in metre units
  lengthUnit: 0.04,
  numSolverIterations: 8,
  numInternalPgsIterations: 2,
  normalizedAllowedLinearError: 0.0005,
  normalizedPredictionDistance: 0.001,

  // Material properties (matte ABS/acrylic dominoes on studio surface)
  dominoDensity: 1250, // kg/m^3 -> ~0.0044 kg for default 1.6×4.0×0.55 cm tile
  defaultFriction: 0.58,
  floorFriction: 0.85,
  dominoRestitution: 0.16,
  floorRestitution: 0.08,
  linearDamping: 0.04,
  angularDamping: 0.08,

  // Push impulse applied at ~80% of domino height along forward (+Z) axis
  pushHeightFraction: 0.8,
  // Target forward tip velocity scale (impulse = mass * pushVelocity * sqrt(gravityScale))
  pushVelocityMs: 0.72,

  // Completion detection
  quietWindowSec: 0.75,
  quietLinearSpeed: 0.025,
  quietAngularSpeed: 0.25,
  minPlaySecBeforeQuiet: 0.45,
  maxSimDurationSec: 28,
} as const;

export interface PushImpulse {
  impulse: [number, number, number];
  point: [number, number, number];
}

/**
 * Compute forward push impulse at 80% tile height, scaled for tile mass and gravity.
 */
export function computePushImpulse(
  position: [number, number, number],
  forward: [number, number, number],
  dimensions: DominoDimensions,
  gravityScale = 1.0
): PushImpulse {
  const w = dimensions.width / 100;
  const h = dimensions.height / 100;
  const t = dimensions.thickness / 100;
  const mass = w * h * t * PHYSICS_CONFIG.dominoDensity;

  // Taller dominoes need slightly proportionally scaled tip velocity (v ~ sqrt(g * h))
  const heightScale = Math.sqrt(Math.max(0.4, dimensions.height / 4.0));
  const gravFactor = Math.sqrt(Math.max(0.2, gravityScale));
  const mag = mass * PHYSICS_CONFIG.pushVelocityMs * heightScale * gravFactor;

  // Apply at 80% height from floor (centre is at 50% height => +0.30 * h offset)
  const yOffset = (PHYSICS_CONFIG.pushHeightFraction - 0.5) * h;

  return {
    impulse: [forward[0] * mag, 0, forward[2] * mag],
    point: [position[0], position[1] + yOffset, position[2]],
  };
}

/**
 * Configure a Rapier world's integration parameters for centimetre-scale stability.
 */
export function configureRapierWorld(world: {
  integrationParameters: {
    dt: number;
    lengthUnit?: number;
    numSolverIterations: number;
    numInternalPgsIterations?: number;
    normalizedAllowedLinearError?: number;
    normalizedPredictionDistance?: number;
  };
}) {
  const ip = world.integrationParameters;
  ip.dt = PHYSICS_CONFIG.fixedDt;
  if ('lengthUnit' in ip) {
    ip.lengthUnit = PHYSICS_CONFIG.lengthUnit;
  }
  ip.numSolverIterations = PHYSICS_CONFIG.numSolverIterations;
  if ('numInternalPgsIterations' in ip) {
    ip.numInternalPgsIterations = PHYSICS_CONFIG.numInternalPgsIterations;
  }
  if ('normalizedAllowedLinearError' in ip) {
    ip.normalizedAllowedLinearError = PHYSICS_CONFIG.normalizedAllowedLinearError;
  }
  if ('normalizedPredictionDistance' in ip) {
    ip.normalizedPredictionDistance = PHYSICS_CONFIG.normalizedPredictionDistance;
  }
}
