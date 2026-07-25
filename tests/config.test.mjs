import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../assets/js/game/config.js";

test("moderate difficulty uses a forgiving shared ball and cup scale", () => {
  assert.equal(GAME_CONFIG.physics.ballRadius, 0.028);
  assert.equal(GAME_CONFIG.cup.outerRadius, 0.060);
  assert.equal(GAME_CONFIG.sink.innerRadius, 0.050);
  assert.equal(GAME_CONFIG.sink.dwellMs, 100);
  assert.equal(GAME_CONFIG.cup.rimRestitution, 0.28);
  assert.equal(GAME_CONFIG.cup.bottomRestitution, 0.12);
  assert.ok(
    GAME_CONFIG.physics.ballRadius < GAME_CONFIG.sink.innerRadius,
    "the ball must have useful clearance inside the scoring radius",
  );
  assert.ok(
    Math.abs(
      GAME_CONFIG.cup.wallRadius
        - GAME_CONFIG.cup.wallHalfWidth
        - GAME_CONFIG.sink.innerRadius,
    ) < 1e-9,
    "the physical inner wall must match the scoring radius",
  );
});

test("moderate controls provide finer aim and a longer charge window", () => {
  assert.equal(GAME_CONFIG.aim.sensitivity, 0.0015);
  assert.equal(GAME_CONFIG.throw.chargeCycleMs, 2_000);
  assert.deepEqual(GAME_CONFIG.rack, {
    centerZ: -0.82,
    spacingX: 0.125,
    spacingZ: 0.110,
    y: 0.79,
  });
});
