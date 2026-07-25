import assert from "node:assert/strict";
import test from "node:test";
import {
  CAMERA_VIEW,
  getCameraFrame,
} from "../assets/js/game/camera-view.js";

test("the approved camera uses the moderate top-down composition", () => {
  assert.equal(CAMERA_VIEW.fov, 54);
  assert.deepEqual(CAMERA_VIEW.position, {
    x: 0,
    y: 1.32,
    z: 1.55,
  });
  assert.deepEqual(CAMERA_VIEW.initialTarget, {
    x: 0,
    y: 0.76,
    z: -0.75,
  });

  const depth =
    CAMERA_VIEW.position.z - CAMERA_VIEW.initialTarget.z;
  const drop =
    CAMERA_VIEW.position.y - CAMERA_VIEW.initialTarget.y;
  const angle = Math.atan2(drop, depth) * 180 / Math.PI;
  assert.ok(angle >= 12 && angle <= 14);
});

test("aiming keeps the approved downward target and horizontal follow", () => {
  const aim = { yaw: 0.2, pitch: 0.48 };
  const frame = getCameraFrame({
    position: { x: 0, y: 0.84, z: 1 },
  }, aim);

  assert.ok(
    Math.abs(frame.followX - Math.sin(aim.yaw) * 0.04) < 1e-12,
  );
  assert.deepEqual(frame.target, {
    x: Math.sin(aim.yaw) * 0.18,
    y: 0.72 + aim.pitch * 0.12,
    z: -0.75,
  });
});

test("ball flight retains the subtle horizontal and vertical follow", () => {
  const frame = getCameraFrame({
    position: { x: 0.25, y: 1.4, z: 0.5 },
  }, { yaw: 0.2, pitch: 0.48 });

  assert.equal(frame.followX, 0.25 * 0.08);
  assert.deepEqual(frame.target, {
    x: 0.25 * 0.08,
    y: 0.78 + (1.4 - 0.84) * 0.05,
    z: -0.75,
  });
});
