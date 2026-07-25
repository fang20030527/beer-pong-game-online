export const CAMERA_VIEW = Object.freeze({
  fov: 54,
  position: Object.freeze({ x: 0, y: 1.32, z: 1.55 }),
  initialTarget: Object.freeze({ x: 0, y: 0.76, z: -0.75 }),
  targetZ: -0.75,
  aimTargetBaseY: 0.72,
  aimPitchInfluence: 0.12,
  ballTargetBaseY: 0.78,
  ballReferenceY: 0.84,
  ballHeightInfluence: 0.05,
  ballPositionFollow: 0.08,
  aimPositionFollow: 0.04,
  ballTargetFollow: 0.08,
  aimTargetFollow: 0.18,
});

export function getCameraFrame(ballSample, aim) {
  const ballInFront = ballSample.position.z < 0.84;
  return {
    followX: ballInFront
      ? ballSample.position.x * CAMERA_VIEW.ballPositionFollow
      : Math.sin(aim.yaw) * CAMERA_VIEW.aimPositionFollow,
    target: {
      x: ballInFront
        ? ballSample.position.x * CAMERA_VIEW.ballTargetFollow
        : Math.sin(aim.yaw) * CAMERA_VIEW.aimTargetFollow,
      y: ballInFront
        ? CAMERA_VIEW.ballTargetBaseY
          + Math.max(
            0,
            ballSample.position.y - CAMERA_VIEW.ballReferenceY,
          ) * CAMERA_VIEW.ballHeightInfluence
        : CAMERA_VIEW.aimTargetBaseY
          + aim.pitch * CAMERA_VIEW.aimPitchInfluence,
      z: CAMERA_VIEW.targetZ,
    },
  };
}
