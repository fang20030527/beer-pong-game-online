import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../assets/js/game/config.js";
import { createSinkTracker } from "../assets/js/game/sink-detector.js";

const cup = {
  id: "cup-0",
  x: 0,
  y: 0.9,
  z: -0.8,
  innerRadius: GAME_CONFIG.sink.innerRadius,
};

test("a downward crossing scores after the simple dwell window", () => {
  const tracker = createSinkTracker([cup]);

  assert.equal(
    tracker.sample({ x: 0, y: 0.92, z: -0.8, velocityY: -1 }, 0),
    null,
  );
  assert.equal(
    tracker.sample({ x: 0, y: 0.88, z: -0.8, velocityY: -0.8 }, 30),
    null,
  );
  assert.equal(
    tracker.sample({ x: 0, y: 0.85, z: -0.8, velocityY: -0.3 }, 75),
    null,
  );
  assert.equal(
    tracker.sample({ x: 0, y: 0.84, z: -0.8, velocityY: 0 }, 81),
    "cup-0",
  );
});

test("rim-only passes, upward motion, and late observation do not sink", () => {
  const tracker = createSinkTracker([cup]);

  tracker.sample({ x: 0.07, y: 0.92, z: -0.8, velocityY: -1 }, 0);
  assert.equal(
    tracker.sample({ x: 0.07, y: 0.84, z: -0.8, velocityY: -1 }, 200),
    null,
  );

  tracker.reset();
  tracker.sample({ x: 0, y: 0.88, z: -0.8, velocityY: 1 }, 0);
  assert.equal(
    tracker.sample({ x: 0, y: 0.86, z: -0.8, velocityY: 0 }, 200),
    null,
  );
});

test("leaving the cup before dwell time cancels the candidate", () => {
  const tracker = createSinkTracker([cup]);

  tracker.sample({ x: 0, y: 0.92, z: -0.8, velocityY: -1 }, 0);
  tracker.sample({ x: 0, y: 0.88, z: -0.8, velocityY: -1 }, 30);
  tracker.sample({ x: 0.2, y: 0.84, z: -0.8, velocityY: -1 }, 60);

  assert.equal(
    tracker.sample({ x: 0, y: 0.83, z: -0.8, velocityY: 0 }, 200),
    null,
  );
});
