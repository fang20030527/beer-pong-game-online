import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../assets/js/game/config.js";
import { createPhysicsWorld } from "../assets/js/game/physics-world.js";
import { createRackPositions } from "../assets/js/game/rack-layout.js";
import { createSinkTracker } from "../assets/js/game/sink-detector.js";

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
  const physics = await createPhysicsWorld();
  const cups = createRackPositions().map((cup) => ({
    ...cup,
    y: cup.y + GAME_CONFIG.cup.height,
    innerRadius: GAME_CONFIG.sink.innerRadius,
  }));
  const tracker = createSinkTracker(cups);
  let sunkCupId = null;

  physics.launch({ yaw: 0, pitch: 0.44, speed: 4.8 });
  for (let frame = 0; frame < 480 && !sunkCupId; frame += 1) {
    const observation = physics.step(1 / 60);
    sunkCupId = tracker.sample(observation.ball, frame * (1_000 / 60));
    if (observation.outOfBounds) break;
  }

  assert.ok(
    cups.some((cup) => cup.id === sunkCupId),
    "expected the throw to settle inside a physical cup",
  );
  physics.dispose();
});
