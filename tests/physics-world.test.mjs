import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../assets/js/game/config.js";
import { createPhysicsWorld } from "../assets/js/game/physics-world.js";
import { createRackPositions } from "../assets/js/game/rack-layout.js";
import { createSinkTracker } from "../assets/js/game/sink-detector.js";

function createCupVolumes() {
  return createRackPositions().map((cup) => ({
    ...cup,
    y: cup.y + GAME_CONFIG.cup.height,
    innerRadius: GAME_CONFIG.sink.innerRadius,
  }));
}

async function simulateThrow(
  { yaw, pitch, speed },
  { assistEnabled = true } = {},
) {
  const physics = await createPhysicsWorld({ assistEnabled });
  const tracker = createSinkTracker(createCupVolumes());
  let sunkCupId = null;

  physics.launch({ yaw, pitch, speed });
  for (let frame = 0; frame < 480 && !sunkCupId; frame += 1) {
    const observation = physics.step(1 / 60);
    sunkCupId = tracker.sample(observation.ball, frame * (1_000 / 60));
    if (observation.outOfBounds) break;
  }

  physics.dispose();
  return sunkCupId;
}

test("launch advances the ball toward the rack", async () => {
  const physics = await createPhysicsWorld();
  const ready = physics.getBallSample();

  physics.launch({ yaw: 0, pitch: 0.48, speed: 7 });
  for (let index = 0; index < 30; index += 1) {
    physics.step(1 / 60);
  }

  const moved = physics.getBallSample();
  assert.ok(moved.z < ready.z);
  assert.ok(moved.y > 0);
  physics.dispose();
});

test("large display delays cannot cause an unbounded physics catch-up", async () => {
  const physics = await createPhysicsWorld();
  physics.launch({ yaw: 0, pitch: 0.48, speed: 7 });

  assert.equal(physics.step(2).steps, 5);
  physics.dispose();
});

test("out-of-bounds balls reset and cups can be removed", async () => {
  const physics = await createPhysicsWorld();
  const ready = physics.getBallSample().position;

  physics.setBallTranslation({ x: 10, y: -2, z: 10 });
  assert.equal(physics.step(1 / 60).outOfBounds, true);
  physics.resetBall();
  assert.deepEqual(physics.getBallSample().position, ready);

  physics.removeCup("cup-4");
  assert.equal(physics.getActiveCupIds().includes("cup-4"), false);
  assert.throws(() => physics.removeCup("missing"), /Unknown cup/);

  physics.resetRack();
  assert.equal(physics.getActiveCupIds().length, 10);
  assert.equal(physics.getActiveCupIds().includes("cup-4"), true);
  physics.dispose();
});

test("a reachable legal throw can sink a cup in the physical rack", async () => {
  const sunkCupId = await simulateThrow({ yaw: 0, pitch: 0.44, speed: 4.8 });
  const cups = createCupVolumes();
  assert.ok(
    cups.some((cup) => cup.id === sunkCupId),
    "expected the throw to settle inside a physical cup",
  );
});

test("nearby central throws provide multiple physical sink solutions", async () => {
  const throws = [
    { yaw: -0.03, pitch: 0.48, speed: 4.8 },
    { yaw: 0, pitch: 0.48, speed: 4.8 },
    { yaw: 0.03, pitch: 0.48, speed: 4.8 },
    { yaw: -0.03, pitch: 0.48, speed: 5.0 },
    { yaw: 0, pitch: 0.48, speed: 5.0 },
    { yaw: 0.03, pitch: 0.48, speed: 5.0 },
    { yaw: -0.03, pitch: 0.48, speed: 5.1 },
    { yaw: 0, pitch: 0.48, speed: 5.1 },
    { yaw: 0.03, pitch: 0.48, speed: 5.1 },
  ];
  const results = [];

  for (const throwConfig of throws) {
    results.push(await simulateThrow(throwConfig));
  }

  assert.ok(
    results.filter(Boolean).length >= 4,
    "expected at least four nearby physical sink solutions",
  );
});

test("light assistance converts a deterministic near miss into a sink", async () => {
  const throwConfig = { yaw: 0, pitch: 0.42, speed: 4.9 };

  assert.equal(
    await simulateThrow(throwConfig, { assistEnabled: false }),
    null,
  );
  assert.ok(await simulateThrow(throwConfig));
});

async function sampleCupApproach({
  assistEnabled,
  removeTarget = false,
}) {
  const physics = await createPhysicsWorld({ assistEnabled });
  physics.launch({ yaw: 0, pitch: 0.48, speed: 4.8 });
  if (removeTarget) physics.removeCup("cup-0");
  physics.setBallTranslation({ x: 0.05, y: 1.02, z: -0.64 });
  physics.setBallVelocity({ x: 0, y: -1.2, z: -1.7 });
  physics.step(1 / 60);
  const sample = physics.getBallSample();
  physics.dispose();
  return sample;
}

test("physics applies assist only toward active cups", async () => {
  const assisted = await sampleCupApproach({ assistEnabled: true });
  const unassisted = await sampleCupApproach({ assistEnabled: false });
  const removed = await sampleCupApproach({
    assistEnabled: true,
    removeTarget: true,
  });

  assert.ok(assisted.velocity.x < unassisted.velocity.x);
  assert.ok(assisted.velocity.z < unassisted.velocity.z);
  assert.ok(
    Math.abs(assisted.velocity.y - unassisted.velocity.y) < 1e-9,
  );
  assert.ok(Math.abs(removed.velocity.x - unassisted.velocity.x) < 1e-9);
  assert.ok(Math.abs(removed.velocity.z - unassisted.velocity.z) < 1e-9);
});
