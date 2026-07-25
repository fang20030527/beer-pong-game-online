export const GAME_CONFIG = Object.freeze({
  cupCount: 10,
  aim: Object.freeze({
    minYaw: -0.34,
    maxYaw: 0.34,
    minPitch: 0.24,
    maxPitch: 0.78,
    initialPitch: 0.48,
  }),
  throw: Object.freeze({
    minSpeed: 2.6,
    maxSpeed: 8.8,
    chargeExponent: 1.6,
    maxDurationMs: 8_000,
  }),
  physics: Object.freeze({
    timestep: 1 / 60,
    gravity: -9.81,
    ballRadius: 0.035,
    ballMass: 0.0027,
  }),
  sink: Object.freeze({
    innerRadius: 0.043,
    dwellMs: 180,
  }),
});
