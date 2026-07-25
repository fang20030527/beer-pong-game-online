import { GAME_CONFIG } from "./config.js";

const TARGET_TIE_EPSILON = 1e-6;

function finite(...values) {
  return values.every(Number.isFinite);
}

function timeToRim(ball, rimY, gravity) {
  const height = ball.y - rimY;
  const discriminant =
    ball.velocity.y ** 2 - 2 * gravity * height;
  if (discriminant < 0) return null;

  const time =
    (-ball.velocity.y - Math.sqrt(discriminant)) / gravity;
  return Number.isFinite(time) && time > 0 ? time : null;
}

function limitVector(x, z, limit) {
  const magnitude = Math.hypot(x, z);
  if (magnitude <= limit || magnitude === 0) return { x, z };
  const scale = limit / magnitude;
  return { x: x * scale, z: z * scale };
}

function findTarget(ball, cups, {
  captureRadius,
  maxHeight,
  gravity,
}) {
  let target = null;
  let runnerUpDistance = Number.POSITIVE_INFINITY;

  for (const cup of cups) {
    if (!finite(cup?.x, cup?.y, cup?.z)) continue;
    const height = ball.y - cup.y;
    if (height < 0 || height > maxHeight) continue;

    const time = timeToRim(ball, cup.y, gravity);
    if (time === null) continue;
    const predictedX = ball.x + ball.velocity.x * time;
    const predictedZ = ball.z + ball.velocity.z * time;
    const distance = Math.hypot(
      cup.x - predictedX,
      cup.z - predictedZ,
    );
    if (distance > captureRadius) continue;
    if (target && distance >= target.distance) {
      runnerUpDistance = Math.min(runnerUpDistance, distance);
      continue;
    }
    if (target) runnerUpDistance = target.distance;
    target = { cup, distance, predictedX, predictedZ, time };
  }

  if (
    target
    && runnerUpDistance - target.distance <= TARGET_TIE_EPSILON
  ) {
    return null;
  }
  return target;
}

function correctVelocity(original, target, {
  captureRadius,
  deadZoneRadius,
  maxAcceleration,
  maxCorrectionSpeed,
  timestep,
}) {
  const normalizedDistance =
    (target.distance - deadZoneRadius)
    / (captureRadius - deadZoneRadius);
  const weight =
    4 * normalizedDistance * (1 - normalizedDistance);
  const wanted = limitVector(
    ((target.cup.x - target.predictedX) / target.time) * weight,
    ((target.cup.z - target.predictedZ) / target.time) * weight,
    maxCorrectionSpeed,
  );
  const change = limitVector(
    wanted.x,
    wanted.z,
    maxAcceleration * timestep,
  );

  return {
    x: original.x + change.x,
    y: original.y,
    z: original.z + change.z,
  };
}

export function applyCupAssist(
  ball,
  cups,
  {
    enabled = GAME_CONFIG.assist.enabled,
    captureRadius = GAME_CONFIG.assist.captureRadius,
    deadZoneRadius = GAME_CONFIG.sink.innerRadius,
    maxHeight = GAME_CONFIG.assist.maxHeight,
    maxAcceleration = GAME_CONFIG.assist.maxAcceleration,
    maxCorrectionSpeed = GAME_CONFIG.assist.maxCorrectionSpeed,
    gravity = GAME_CONFIG.physics.gravity,
    timestep = GAME_CONFIG.physics.timestep,
  } = {},
) {
  const original = {
    x: ball?.velocity?.x,
    y: ball?.velocity?.y,
    z: ball?.velocity?.z,
  };
  if (
    !enabled
    || !Array.isArray(cups)
    || cups.length === 0
    || !finite(
      ball?.x,
      ball?.y,
      ball?.z,
      original.x,
      original.y,
      original.z,
      captureRadius,
      deadZoneRadius,
      maxHeight,
      maxAcceleration,
      maxCorrectionSpeed,
      gravity,
      timestep,
    )
    || original.y >= 0
    || gravity >= 0
    || captureRadius <= 0
    || deadZoneRadius < 0
    || deadZoneRadius >= captureRadius
    || maxHeight <= 0
    || maxAcceleration <= 0
    || maxCorrectionSpeed <= 0
    || timestep <= 0
  ) {
    return original;
  }

  const settings = {
    captureRadius,
    deadZoneRadius,
    maxHeight,
    maxAcceleration,
    maxCorrectionSpeed,
    gravity,
    timestep,
  };
  const target = findTarget(ball, cups, settings);
  if (!target || target.distance <= deadZoneRadius) return original;
  return correctVelocity(original, target, settings);
}
