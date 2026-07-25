import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../assets/js/game/config.js";
import { applyCupAssist } from "../assets/js/game/cup-assist.js";

const cup = Object.freeze({ id: "cup-0", x: 0, y: 0.9, z: -0.8 });
const options = Object.freeze({
  ...GAME_CONFIG.assist,
  gravity: GAME_CONFIG.physics.gravity,
  timestep: GAME_CONFIG.physics.timestep,
});

function createBall(overrides = {}) {
  return {
    x: 0.05,
    y: 1.02,
    z: -0.64,
    velocity: { x: 0, y: -1.2, z: -1.7 },
    ...overrides,
  };
}

test("descending near-cup trajectories receive horizontal correction", () => {
  const ball = createBall();
  const corrected = applyCupAssist(ball, [cup], options);

  assert.ok(corrected.x < ball.velocity.x);
  assert.ok(corrected.z < ball.velocity.z);
  assert.equal(corrected.y, ball.velocity.y);
});

test("the nearest predicted active cup is the only target", () => {
  const ball = createBall({ x: 0.04, z: -0.66 });
  const left = { id: "left", x: -0.02, y: 0.9, z: -0.8 };
  const right = { id: "right", x: 0.06, y: 0.9, z: -0.8 };

  const both = applyCupAssist(ball, [left, right], options);
  const rightOnly = applyCupAssist(ball, [right], options);
  const removedRight = applyCupAssist(ball, [left], options);

  assert.deepEqual(both, rightOnly);
  assert.notDeepEqual(removedRight, rightOnly);
});

test("invalid cup input is a numerical no-op", () => {
  const ball = createBall();

  assert.deepEqual(applyCupAssist(ball, null, options), ball.velocity);
});

test("ineligible trajectories keep their original velocity", () => {
  const cases = [
    createBall({ velocity: { x: 0, y: 0.2, z: -1.7 } }),
    createBall({ y: 0.89 }),
    createBall({ y: 1.13 }),
    createBall({ x: 0.5 }),
  ];

  for (const ball of cases) {
    assert.deepEqual(applyCupAssist(ball, [cup], options), ball.velocity);
  }
});

test("correction obeys acceleration and speed limits", () => {
  const ball = createBall();
  const corrected = applyCupAssist(ball, [cup], options);
  const delta = Math.hypot(
    corrected.x - ball.velocity.x,
    corrected.z - ball.velocity.z,
  );

  assert.ok(
    delta <= options.maxAcceleration * options.timestep + 1e-12,
  );
  assert.equal(corrected.y, ball.velocity.y);
});

test("predicted good throws stay untouched inside the sink radius", () => {
  const ball = createBall({ x: 0, z: -0.6704 });

  assert.deepEqual(applyCupAssist(ball, [cup], options), ball.velocity);
});

test("equally close cups do not create a directional bias", () => {
  const ball = createBall({ x: 0, z: -0.66 });
  const cups = [
    { id: "left", x: -0.0625, y: 0.9, z: -0.8 },
    { id: "right", x: 0.0625, y: 0.9, z: -0.8 },
  ];

  assert.deepEqual(applyCupAssist(ball, cups, options), ball.velocity);
});

test("disabled or non-finite input is a numerical no-op", () => {
  const ball = createBall();

  assert.deepEqual(
    applyCupAssist(ball, [cup], { ...options, enabled: false }),
    ball.velocity,
  );
  assert.deepEqual(
    applyCupAssist(
      { ...ball, x: Number.NaN },
      [cup],
      options,
    ),
    ball.velocity,
  );
  assert.deepEqual(applyCupAssist(ball, [], options), ball.velocity);
});
