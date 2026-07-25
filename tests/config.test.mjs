import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../assets/js/game/config.js";

test("simple difficulty uses a forgiving shared ball and cup scale", () => {
  assert.equal(GAME_CONFIG.physics.ballRadius, 0.028);
  assert.equal(GAME_CONFIG.cup.outerRadius, 0.060);
  assert.equal(GAME_CONFIG.sink.innerRadius, 0.054);
  assert.equal(GAME_CONFIG.sink.dwellMs, 50);
  assert.equal(GAME_CONFIG.cup.rimRestitution, 0.28);
  assert.equal(GAME_CONFIG.cup.bottomRestitution, 0.12);
  assert.ok(
    GAME_CONFIG.physics.ballRadius < GAME_CONFIG.sink.innerRadius,
    "the ball must have useful clearance inside the scoring radius",
  );
  assert.ok(
    GAME_CONFIG.sink.innerRadius <= GAME_CONFIG.cup.outerRadius,
    "the scoring radius must stay inside the rendered rim",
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

test("simple difficulty enables bounded cup assistance", () => {
  assert.deepEqual(GAME_CONFIG.assist, {
    enabled: true,
    captureRadius: 0.095,
    maxHeight: 0.22,
    maxAcceleration: 3.0,
    maxCorrectionSpeed: 0.55,
  });
});
