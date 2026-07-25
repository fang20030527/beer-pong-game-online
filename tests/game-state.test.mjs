import assert from "node:assert/strict";
import test from "node:test";
import {
  PHASES,
  chargeToSpeed,
  createInitialGameState,
  elapsedToCharge,
  reduceGame,
} from "../assets/js/game/game-state.js";

test("a practice rack starts ready with ten cups", () => {
  const state = createInitialGameState();

  assert.equal(state.phase, PHASES.READY);
  assert.equal(state.remainingCupIds.length, 10);
  assert.equal(state.throws, 0);
  assert.equal(state.sinks, 0);
});

test("aim and charge remain inside playable limits", () => {
  let state = createInitialGameState();
  state = reduceGame(state, { type: "AIM_DELTA", yaw: 99, pitch: -99 });
  state = reduceGame(state, { type: "START_CHARGE" });
  state = reduceGame(state, { type: "SET_CHARGE", charge: 2 });

  assert.deepEqual(state.aim, { yaw: 0.34, pitch: 0.24 });
  assert.equal(state.charge, 1);
  assert.equal(state.phase, PHASES.CHARGING);
});

test("short presses produce controlled throws before power ramps up", () => {
  assert.equal(chargeToSpeed(0), 2.6);
  assert.ok(chargeToSpeed(0.2) < 3.2);
  assert.ok(chargeToSpeed(0.5) < 4.7);
  assert.equal(chargeToSpeed(1), 8.8);
});

test("charge rises and falls over a two-second cycle", () => {
  assert.equal(elapsedToCharge(0), 0);
  assert.equal(elapsedToCharge(500), 0.5);
  assert.equal(elapsedToCharge(1_000), 1);
  assert.equal(elapsedToCharge(1_500), 0.5);
  assert.equal(elapsedToCharge(2_000), 0);
});

test("a released throw can resolve a sink", () => {
  let state = createInitialGameState();
  state = reduceGame(state, { type: "START_CHARGE" });
  state = reduceGame(state, { type: "SET_CHARGE", charge: 0.5 });
  state = reduceGame(state, { type: "RELEASE_THROW" });

  assert.equal(state.phase, PHASES.BALL_IN_FLIGHT);
  assert.equal(state.launchSpeed, chargeToSpeed(0.5));
  assert.equal(state.throws, 1);

  state = reduceGame(state, { type: "BEGIN_RESOLUTION" });
  state = reduceGame(state, { type: "RESOLVE_SINK", cupId: "cup-4" });

  assert.equal(state.phase, PHASES.READY);
  assert.equal(state.sinks, 1);
  assert.equal(state.remainingCupIds.includes("cup-4"), false);
});

test("the final cup completes the rack and reset starts over", () => {
  let state = {
    ...createInitialGameState(),
    phase: PHASES.RESOLVING,
    throws: 12,
    sinks: 9,
    remainingCupIds: ["cup-9"],
  };

  state = reduceGame(state, { type: "RESOLVE_SINK", cupId: "cup-9" });
  assert.equal(state.phase, PHASES.RACK_CLEARED);
  assert.equal(state.sinks, 10);

  state = reduceGame(state, { type: "RESET_RACK" });
  assert.equal(state.phase, PHASES.READY);
  assert.equal(state.throws, 0);
  assert.equal(state.remainingCupIds.length, 10);
});

test("pause reasons can change without losing the resumable phase", () => {
  let state = reduceGame(createInitialGameState(), { type: "START_CHARGE" });
  state = reduceGame(state, { type: "PAUSE", reason: "portrait" });
  state = reduceGame(state, { type: "PAUSE", reason: "context-lost" });

  assert.equal(state.phase, PHASES.PAUSED);
  assert.equal(state.resumePhase, PHASES.CHARGING);
  assert.equal(state.pauseReason, "context-lost");

  state = reduceGame(state, { type: "RESUME" });
  assert.equal(state.phase, PHASES.CHARGING);
});
