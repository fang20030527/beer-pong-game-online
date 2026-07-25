import assert from "node:assert/strict";
import test from "node:test";
import { createSinkTracker } from "../assets/js/game/sink-detector.js";

const cup = {
  id: "cup-0",
  x: 0,
  y: 0.9,
  z: -0.8,
  innerRadius: 0.043,
};

test("a downward rim crossing that dwells inside confirms a sink", () => {
  const tracker = createSinkTracker([cup], { dwellMs: 180 });

  assert.equal(
    tracker.sample({ x: 0, y: 0.92, z: -0.8, velocityY: -1 }, 0),
    null,
  );
  assert.equal(
    tracker.sample({ x: 0, y: 0.88, z: -0.8, velocityY: -0.8 }, 40),
    null,
  );
  assert.equal(
    tracker.sample({ x: 0, y: 0.84, z: -0.8, velocityY: 0 }, 230),
    "cup-0",
  );
});

test("rim-only passes, upward motion, and late observation do not sink", () => {
  const tracker = createSinkTracker([cup], { dwellMs: 180 });

  tracker.sample({ x: 0.06, y: 0.92, z: -0.8, velocityY: -1 }, 0);
  assert.equal(
    tracker.sample({ x: 0.06, y: 0.84, z: -0.8, velocityY: -1 }, 300),
    null,
  );

  tracker.reset();
  tracker.sample({ x: 0, y: 0.88, z: -0.8, velocityY: 1 }, 0);
  assert.equal(
    tracker.sample({ x: 0, y: 0.86, z: -0.8, velocityY: 0 }, 300),
    null,
  );
});

test("leaving the cup before dwell time cancels the candidate", () => {
  const tracker = createSinkTracker([cup], { dwellMs: 180 });

  tracker.sample({ x: 0, y: 0.92, z: -0.8, velocityY: -1 }, 0);
  tracker.sample({ x: 0, y: 0.88, z: -0.8, velocityY: -1 }, 40);
  tracker.sample({ x: 0.2, y: 0.84, z: -0.8, velocityY: -1 }, 100);

  assert.equal(
    tracker.sample({ x: 0, y: 0.83, z: -0.8, velocityY: 0 }, 300),
    null,
  );
});
