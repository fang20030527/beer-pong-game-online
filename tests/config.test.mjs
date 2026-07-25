import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../assets/js/game/config.js";

test("larger cups share forgiving visual and physical dimensions", () => {
  assert.equal(GAME_CONFIG.physics.ballRadius, 0.028);
  assert.deepEqual(GAME_CONFIG.cup, {
    outerRadius: 0.072,
    bottomRadius: 0.055,
    height: 0.11,
    rimTubeRadius: 0.005,
    wallRadius: 0.070,
    wallHalfWidth: 0.010,
    wallHalfHeight: 0.055,
    wallHalfDepth: 0.019,
    rimRestitution: 0.28,
    bottomRestitution: 0.12,
  });
  assert.deepEqual(GAME_CONFIG.sink, {
    innerRadius: 0.065,
    dwellMs: 50,
  });
  assert.ok(
    Math.abs(
      GAME_CONFIG.cup.wallRadius
        - GAME_CONFIG.cup.wallHalfWidth
        - 0.060,
    ) < 1e-9,
    "the physical inner wall radius must remain 0.060",
  );
  assert.ok(
    GAME_CONFIG.sink.innerRadius <= GAME_CONFIG.cup.outerRadius,
    "the scoring radius must stay inside the rendered rim",
  );
});

test("larger cups preserve controls and ball physics", () => {
  assert.equal(GAME_CONFIG.physics.gravity, -9.81);
  assert.equal(GAME_CONFIG.aim.sensitivity, 0.0015);
  assert.equal(GAME_CONFIG.throw.chargeCycleMs, 2_000);
  assert.deepEqual(GAME_CONFIG.rack, {
    centerZ: -0.82,
    spacingX: 0.150,
    spacingZ: 0.132,
    y: 0.79,
  });
});

test("larger cups retain proportionate bounded assistance", () => {
  assert.deepEqual(GAME_CONFIG.assist, {
    enabled: true,
    captureRadius: 0.114,
    maxHeight: 0.22,
    maxAcceleration: 3.0,
    maxCorrectionSpeed: 0.55,
  });
});
