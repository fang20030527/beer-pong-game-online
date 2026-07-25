# Beer Pong WebGL Remake Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the homepage's third-party Beer Pong iframe with an original, mobile-first WebGL throwing-practice game.

**Architecture:** Keep the existing static website and add a separately bundled game runtime. Pure state, input, sink-detection, rack-layout, and quality-policy modules remain testable without WebGL; Three.js renders the room while Rapier owns fixed-step physics, and a small bootstrap module coordinates them through immutable state snapshots.

**Tech Stack:** HTML5, CSS3, JavaScript ES modules, Three.js 0.185.1, `@dimforge/rapier3d-compat` 0.19.3, esbuild 0.28.1, Node.js built-in test runner.

## Global Constraints

- Replace the current homepage iframe; preserve the rest of the existing static site.
- Mobile landscape is the primary play surface; desktop is adapted second.
- The first release includes only the throwing-practice loop: ten cups, aim, charge, throw, collision, sink, reset, rack clear, and session statistics.
- Do not add AI, alternating turns, drunkenness, accounts, leaderboards, persistent scores, player characters, or background music.
- Use original geometry, materials, interface, and sounds; do not extract or ship source-game code or assets.
- Use Three.js for rendering and Rapier for rigid-body physics.
- Physics advances at a fixed timestep and does not change when rendering quality changes.
- Portrait orientation and background tabs pause the simulation without clearing the rack.
- Preserve the existing homepage navigation, SEO guide, supporting pages, analytics, and legal links.
- Support sound, vibration, fullscreen, pause, reduced motion, failure recovery, and an itch.io source-game fallback link.
- Validate at 740×360, 844×390, 1024×768, and 1440×900.

---

## File Structure

- `package.json` — adds the game build and dependency contract.
- `package-lock.json` — locks Three.js, Rapier, and esbuild.
- `assets/js/game/config.js` — immutable gameplay and physics constants.
- `assets/js/game/game-state.js` — pure state machine, aim update, throw and score bookkeeping.
- `assets/js/game/sink-detector.js` — pure cup-entry and dwell-time rules.
- `assets/js/game/rack-layout.js` — deterministic ten-cup placement.
- `assets/js/game/physics-world.js` — Rapier world, bodies, colliders, fixed-step advancement, and observations.
- `assets/js/game/input-controller.js` — touch, pointer, mouse, and keyboard normalization.
- `assets/js/game/lifecycle-controller.js` — orientation, visibility, pause, and fullscreen lifecycle.
- `assets/js/game/quality.js` — rendering-quality selection and degradation policy.
- `assets/js/game/scene-renderer.js` — original Three.js bar scene, camera, meshes, and visual effects.
- `assets/js/game/effects.js` — programmatic impact/sink audio and injected haptics.
- `assets/js/game/hud.js` — semantic HTML updates and HUD actions.
- `assets/js/game/main.js` — runtime composition and animation loop.
- `assets/dist/beer-pong-game.js` — generated browser bundle used by the static homepage.
- `assets/js/game-shell.js` — local-game loading, retry, fallback, and fullscreen shell.
- `assets/js/site.js` — starts the new shell while preserving menu and card behavior.
- `assets/css/site.css` — canvas, HUD, controls, loading, pause, results, and responsive styles.
- `index.html` — replaces the iframe with the local canvas host and corrects game copy/schema.
- `about.html` — corrects the source/ownership description.
- `privacy.html` — replaces embedded-third-party-game disclosure with local-game behavior.
- `tests/game-state.test.mjs` — state-machine, charging, scoring, and rack-clear tests.
- `tests/sink-detector.test.mjs` — downward entry, dwell, and false-positive tests.
- `tests/rack-layout.test.mjs` — rack count, symmetry, and spacing tests.
- `tests/physics-world.test.mjs` — fixed-step, out-of-bounds, and cup-removal integration tests.
- `tests/input-controller.test.mjs` — touch/pointer/keyboard normalization tests.
- `tests/lifecycle-controller.test.mjs` — portrait, visibility, and manual pause tests.
- `tests/quality.test.mjs` — device policy and degradation tests.
- `tests/effects.test.mjs` — mute, reduced effects, and haptic injection tests.
- `tests/game-shell.test.mjs` — local runtime loading, retry, fallback, and fullscreen tests.
- `tests/content.test.mjs` — local-game markup, bundle, copy, privacy, and accessibility contract.

---

### Task 1: Establish the Game Domain and Build Contract

**Files:**
- Modify: `package.json`
- Create: `package-lock.json`
- Create: `assets/js/game/config.js`
- Create: `assets/js/game/game-state.js`
- Create: `tests/game-state.test.mjs`

**Interfaces:**
- Consumes: no game modules.
- Produces:
  - `GAME_CONFIG: Readonly<GameConfig>`
  - `PHASES: Readonly<Record<string, string>>`
  - `createInitialGameState(): GameState`
  - `reduceGame(state: GameState, action: GameAction): GameState`
  - `chargeToSpeed(charge: number): number`

- [ ] **Step 1: Add the dependency and script contract**

Replace `package.json` with:

```json
{
  "name": "beer-pong-game-online",
  "version": "1.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "npm run build:game",
    "build:game": "esbuild assets/js/game/main.js --bundle --format=iife --target=es2020 --minify --sourcemap --outfile=assets/dist/beer-pong-game.js",
    "test": "node --test",
    "filter-backlinks": "node scripts/filter-backlinks.mjs"
  },
  "dependencies": {
    "@dimforge/rapier3d-compat": "0.19.3",
    "three": "0.185.1"
  },
  "devDependencies": {
    "esbuild": "0.28.1"
  }
}
```

Run:

```bash
npm install
```

Expected: `package-lock.json` is created and `npm audit` reports no unresolved install failure.

- [ ] **Step 2: Write the failing state-machine tests**

Create `tests/game-state.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import {
  PHASES,
  chargeToSpeed,
  createInitialGameState,
  reduceGame,
} from "../assets/js/game/game-state.js";

test("initial state starts ready with ten cups and zero attempts", () => {
  const state = createInitialGameState();
  assert.equal(state.phase, PHASES.READY);
  assert.deepEqual(state.remainingCupIds, [
    "cup-0", "cup-1", "cup-2", "cup-3", "cup-4",
    "cup-5", "cup-6", "cup-7", "cup-8", "cup-9",
  ]);
  assert.equal(state.throws, 0);
  assert.equal(state.sinks, 0);
  assert.equal(state.aim.yaw, 0);
  assert.equal(state.aim.pitch, 0.48);
});

test("aim and charge stay within configured bounds", () => {
  let state = createInitialGameState();
  state = reduceGame(state, { type: "AIM_DELTA", yaw: 99, pitch: -99 });
  assert.equal(state.aim.yaw, 0.34);
  assert.equal(state.aim.pitch, 0.24);

  state = reduceGame(state, { type: "START_CHARGE" });
  state = reduceGame(state, { type: "SET_CHARGE", charge: 2 });
  assert.equal(state.phase, PHASES.CHARGING);
  assert.equal(state.charge, 1);
});

test("release counts one throw and resolving a sink removes one cup", () => {
  let state = createInitialGameState();
  state = reduceGame(state, { type: "START_CHARGE" });
  state = reduceGame(state, { type: "SET_CHARGE", charge: 0.5 });
  state = reduceGame(state, { type: "RELEASE_THROW" });
  assert.equal(state.phase, PHASES.BALL_IN_FLIGHT);
  assert.equal(state.throws, 1);
  assert.equal(state.launchSpeed, chargeToSpeed(0.5));

  state = reduceGame(state, { type: "BEGIN_RESOLUTION" });
  state = reduceGame(state, { type: "RESOLVE_SINK", cupId: "cup-4" });
  assert.equal(state.phase, PHASES.READY);
  assert.equal(state.sinks, 1);
  assert.equal(state.remainingCupIds.includes("cup-4"), false);
});

test("clearing the last cup enters rack-cleared and reset starts a fresh rack", () => {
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
  assert.equal(state.remainingCupIds.length, 0);

  state = reduceGame(state, { type: "RESET_RACK" });
  assert.equal(state.phase, PHASES.READY);
  assert.equal(state.throws, 0);
  assert.equal(state.remainingCupIds.length, 10);
});

test("pause preserves the previous phase and resume restores it", () => {
  let state = reduceGame(createInitialGameState(), { type: "START_CHARGE" });
  state = reduceGame(state, { type: "PAUSE", reason: "portrait" });
  assert.equal(state.phase, PHASES.PAUSED);
  assert.equal(state.resumePhase, PHASES.CHARGING);
  assert.equal(state.pauseReason, "portrait");
  state = reduceGame(state, { type: "RESUME" });
  assert.equal(state.phase, PHASES.CHARGING);
});
```

- [ ] **Step 3: Run the state tests and verify failure**

Run:

```bash
node --test tests/game-state.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `assets/js/game/game-state.js`.

- [ ] **Step 4: Add immutable configuration**

Create `assets/js/game/config.js`:

```js
export const GAME_CONFIG = Object.freeze({
  cupCount: 10,
  aim: Object.freeze({
    minYaw: -0.34,
    maxYaw: 0.34,
    minPitch: 0.24,
    maxPitch: 0.78,
    initialPitch: 0.48,
  }),
  throw: Object.freeze({
    minSpeed: 4.8,
    maxSpeed: 10.8,
    maxDurationMs: 8_000,
  }),
  physics: Object.freeze({
    timestep: 1 / 60,
    gravity: -9.81,
    ballRadius: 0.035,
    ballMass: 0.0027,
  }),
  sink: Object.freeze({
    rimY: 0.9,
    innerRadius: 0.043,
    dwellMs: 180,
  }),
});
```

- [ ] **Step 5: Implement the pure game state**

Create `assets/js/game/game-state.js`:

```js
import { GAME_CONFIG } from "./config.js";

export const PHASES = Object.freeze({
  READY: "ready",
  AIMING: "aiming",
  CHARGING: "charging",
  BALL_IN_FLIGHT: "ball-in-flight",
  RESOLVING: "resolving",
  PAUSED: "paused",
  RACK_CLEARED: "rack-cleared",
  FATAL_ERROR: "fatal-error",
});

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const cupIds = () =>
  Array.from({ length: GAME_CONFIG.cupCount }, (_, index) => `cup-${index}`);

export function chargeToSpeed(charge) {
  const value = clamp(charge, 0, 1);
  return GAME_CONFIG.throw.minSpeed
    + (GAME_CONFIG.throw.maxSpeed - GAME_CONFIG.throw.minSpeed) * value;
}

export function createInitialGameState() {
  return {
    phase: PHASES.READY,
    resumePhase: null,
    pauseReason: null,
    aim: { yaw: 0, pitch: GAME_CONFIG.aim.initialPitch },
    charge: 0,
    launchSpeed: 0,
    throws: 0,
    sinks: 0,
    remainingCupIds: cupIds(),
    lastResult: null,
    error: null,
  };
}

export function reduceGame(state, action) {
  switch (action.type) {
    case "AIM_DELTA":
      if (![PHASES.READY, PHASES.AIMING].includes(state.phase)) return state;
      return {
        ...state,
        phase: PHASES.AIMING,
        aim: {
          yaw: clamp(
            state.aim.yaw + action.yaw,
            GAME_CONFIG.aim.minYaw,
            GAME_CONFIG.aim.maxYaw,
          ),
          pitch: clamp(
            state.aim.pitch + action.pitch,
            GAME_CONFIG.aim.minPitch,
            GAME_CONFIG.aim.maxPitch,
          ),
        },
      };
    case "START_CHARGE":
      if (![PHASES.READY, PHASES.AIMING].includes(state.phase)) return state;
      return { ...state, phase: PHASES.CHARGING, charge: 0 };
    case "SET_CHARGE":
      if (state.phase !== PHASES.CHARGING) return state;
      return { ...state, charge: clamp(action.charge, 0, 1) };
    case "RELEASE_THROW":
      if (state.phase !== PHASES.CHARGING) return state;
      return {
        ...state,
        phase: PHASES.BALL_IN_FLIGHT,
        launchSpeed: chargeToSpeed(state.charge),
        throws: state.throws + 1,
        lastResult: null,
      };
    case "BEGIN_RESOLUTION":
      if (state.phase !== PHASES.BALL_IN_FLIGHT) return state;
      return { ...state, phase: PHASES.RESOLVING };
    case "RESOLVE_MISS":
      if (state.phase !== PHASES.RESOLVING) return state;
      return {
        ...state,
        phase: PHASES.READY,
        charge: 0,
        launchSpeed: 0,
        lastResult: "miss",
      };
    case "RESOLVE_SINK": {
      if (
        state.phase !== PHASES.RESOLVING
        || !state.remainingCupIds.includes(action.cupId)
      ) return state;
      const remainingCupIds = state.remainingCupIds.filter(
        (cupId) => cupId !== action.cupId,
      );
      return {
        ...state,
        phase: remainingCupIds.length ? PHASES.READY : PHASES.RACK_CLEARED,
        charge: 0,
        launchSpeed: 0,
        sinks: state.sinks + 1,
        remainingCupIds,
        lastResult: "sink",
      };
    }
    case "PAUSE":
      if (state.phase === PHASES.FATAL_ERROR) return state;
      if (state.phase === PHASES.PAUSED) {
        return { ...state, pauseReason: action.reason };
      }
      return {
        ...state,
        phase: PHASES.PAUSED,
        resumePhase: state.phase,
        pauseReason: action.reason,
      };
    case "RESUME":
      if (state.phase !== PHASES.PAUSED) return state;
      return {
        ...state,
        phase: state.resumePhase ?? PHASES.READY,
        resumePhase: null,
        pauseReason: null,
      };
    case "RESET_RACK":
      return createInitialGameState();
    case "FATAL_ERROR":
      return { ...state, phase: PHASES.FATAL_ERROR, error: action.message };
    default:
      return state;
  }
}
```

- [ ] **Step 6: Run the focused and complete tests**

Run:

```bash
node --test tests/game-state.test.mjs
npm test
```

Expected: both commands PASS.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json assets/js/game/config.js assets/js/game/game-state.js tests/game-state.test.mjs
git commit -m "feat: add Beer Pong game state"
```

---

### Task 2: Define Rack Layout and Sink Rules

**Files:**
- Create: `assets/js/game/rack-layout.js`
- Create: `assets/js/game/sink-detector.js`
- Create: `tests/rack-layout.test.mjs`
- Create: `tests/sink-detector.test.mjs`

**Interfaces:**
- Consumes: `GAME_CONFIG.sink`.
- Produces:
  - `createRackPositions(): ReadonlyArray<CupPosition>`
  - `createSinkTracker(cups: CupVolume[], options?): SinkTracker`
  - `SinkTracker.sample(ball: BallSample, nowMs: number): string | null`
  - `SinkTracker.reset(): void`

- [ ] **Step 1: Write the failing rack tests**

Create `tests/rack-layout.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import { createRackPositions } from "../assets/js/game/rack-layout.js";

test("rack contains ten stable cup ids in four centered rows", () => {
  const rack = createRackPositions();
  assert.equal(rack.length, 10);
  assert.deepEqual(rack.map(({ id }) => id), [
    "cup-0", "cup-1", "cup-2", "cup-3", "cup-4",
    "cup-5", "cup-6", "cup-7", "cup-8", "cup-9",
  ]);
  assert.deepEqual(
    [1, 2, 3, 4].map((row) => rack.filter((cup) => cup.row === row).length),
    [1, 2, 3, 4],
  );
  for (const row of [1, 2, 3, 4]) {
    const cups = rack.filter((cup) => cup.row === row);
    const meanX = cups.reduce((sum, cup) => sum + cup.x, 0) / cups.length;
    assert.ok(Math.abs(meanX) < 1e-9);
  }
});
```

- [ ] **Step 2: Write the failing sink tests**

Create `tests/sink-detector.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import { createSinkTracker } from "../assets/js/game/sink-detector.js";

const cups = [{ id: "cup-0", x: 0, y: 0.845, z: -0.8, innerRadius: 0.043 }];

test("descending center entry that dwells confirms a sink", () => {
  const tracker = createSinkTracker(cups, { dwellMs: 180 });
  assert.equal(tracker.sample(
    { x: 0.01, y: 0.86, z: -0.8, velocityY: -1 },
    0,
  ), null);
  assert.equal(tracker.sample(
    { x: 0.01, y: 0.82, z: -0.8, velocityY: -0.8 },
    40,
  ), null);
  assert.equal(tracker.sample(
    { x: 0.01, y: 0.8, z: -0.8, velocityY: -0.2 },
    230,
  ), "cup-0");
});

test("upward crossing and rim-only passes do not count", () => {
  const tracker = createSinkTracker(cups, { dwellMs: 180 });
  tracker.sample({ x: 0, y: 0.82, z: -0.8, velocityY: 1 }, 0);
  assert.equal(
    tracker.sample({ x: 0, y: 0.88, z: -0.8, velocityY: 0.5 }, 250),
    null,
  );
  tracker.reset();
  tracker.sample({ x: 0.05, y: 0.86, z: -0.8, velocityY: -1 }, 0);
  assert.equal(
    tracker.sample({ x: 0.05, y: 0.8, z: -0.8, velocityY: -0.2 }, 250),
    null,
  );
});

test("leaving the cup before dwell time cancels the candidate", () => {
  const tracker = createSinkTracker(cups, { dwellMs: 180 });
  tracker.sample({ x: 0, y: 0.82, z: -0.8, velocityY: -1 }, 0);
  tracker.sample({ x: 0.2, y: 0.8, z: -0.8, velocityY: -1 }, 100);
  assert.equal(
    tracker.sample({ x: 0, y: 0.8, z: -0.8, velocityY: -1 }, 300),
    null,
  );
});

test("a ball first observed below the rim never creates a sink candidate", () => {
  const tracker = createSinkTracker(cups, { dwellMs: 180 });
  tracker.sample({ x: 0, y: 0.8, z: -0.8, velocityY: -1 }, 0);
  assert.equal(
    tracker.sample({ x: 0, y: 0.79, z: -0.8, velocityY: -0.2 }, 300),
    null,
  );
});
```

- [ ] **Step 3: Run the tests and verify failure**

Run:

```bash
node --test tests/rack-layout.test.mjs tests/sink-detector.test.mjs
```

Expected: FAIL with module-not-found errors.

- [ ] **Step 4: Implement deterministic rack placement**

Create `assets/js/game/rack-layout.js`:

```js
const ROW_COUNTS = Object.freeze([1, 2, 3, 4]);

export function createRackPositions({
  centerZ = -0.82,
  spacingX = 0.105,
  spacingZ = 0.092,
  y = 0.79,
} = {}) {
  const cups = [];
  for (let rowIndex = 0; rowIndex < ROW_COUNTS.length; rowIndex += 1) {
    const count = ROW_COUNTS[rowIndex];
    const row = rowIndex + 1;
    const z = centerZ - rowIndex * spacingZ;
    for (let column = 0; column < count; column += 1) {
      cups.push(Object.freeze({
        id: `cup-${cups.length}`,
        row,
        x: (column - (count - 1) / 2) * spacingX,
        y,
        z,
      }));
    }
  }
  return Object.freeze(cups);
}
```

- [ ] **Step 5: Implement sink tracking**

Create `assets/js/game/sink-detector.js`:

```js
import { GAME_CONFIG } from "./config.js";

const inside = (ball, cup) =>
  Math.hypot(ball.x - cup.x, ball.z - cup.z)
  <= (cup.innerRadius ?? GAME_CONFIG.sink.innerRadius);

export function createSinkTracker(
  cups,
  { dwellMs = GAME_CONFIG.sink.dwellMs } = {},
) {
  let candidates = new Map();
  let previous = null;

  function sample(ball, nowMs) {
    for (const cup of cups) {
      const rimY = cup.y;
      const isInside = inside(ball, cup);
      const isBelowRim = ball.y < rimY;
      const startedAt = candidates.get(cup.id);
      const crossedDownward = previous
        && previous.y >= rimY
        && isBelowRim
        && isInside
        && ball.velocityY < 0;

      if (crossedDownward && startedAt === undefined) {
        candidates.set(cup.id, nowMs);
      }
      if (candidates.has(cup.id)) {
        if (!isInside || !isBelowRim) {
          candidates.delete(cup.id);
        } else if (nowMs - candidates.get(cup.id) >= dwellMs) {
          candidates.delete(cup.id);
          previous = ball;
          return cup.id;
        }
      }
    }
    previous = ball;
    return null;
  }

  return {
    sample,
    removeCup(cupId) {
      candidates.delete(cupId);
    },
    reset() {
      candidates = new Map();
      previous = null;
    },
  };
}
```

- [ ] **Step 6: Run tests and commit**

Run:

```bash
node --test tests/rack-layout.test.mjs tests/sink-detector.test.mjs
npm test
```

Expected: PASS.

Commit:

```bash
git add assets/js/game/rack-layout.js assets/js/game/sink-detector.js tests/rack-layout.test.mjs tests/sink-detector.test.mjs
git commit -m "feat: add Beer Pong rack and sink rules"
```

---

### Task 3: Implement the Rapier Physics World

**Files:**
- Create: `assets/js/game/physics-world.js`
- Create: `tests/physics-world.test.mjs`

**Interfaces:**
- Consumes:
  - `GAME_CONFIG.physics`
  - `createRackPositions()`
- Produces:
  - `createPhysicsWorld(): Promise<PhysicsWorld>`
  - `PhysicsWorld.launch({ yaw, pitch, speed }): void`
  - `PhysicsWorld.step(deltaSeconds): PhysicsObservation`
  - `PhysicsWorld.resetBall(): void`
  - `PhysicsWorld.removeCup(cupId: string): void`
  - `PhysicsWorld.dispose(): void`

- [ ] **Step 1: Write the failing physics integration tests**

Create `tests/physics-world.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import { createPhysicsWorld } from "../assets/js/game/physics-world.js";

test("launch moves the ball forward and fixed stepping stays bounded", async () => {
  const physics = await createPhysicsWorld();
  const ready = physics.getBallSample();
  physics.launch({ yaw: 0, pitch: 0.48, speed: 7 });
  for (let index = 0; index < 30; index += 1) physics.step(1 / 60);
  const moved = physics.getBallSample();
  assert.ok(moved.z < ready.z);
  assert.ok(Number.isFinite(moved.x));
  assert.ok(Number.isFinite(moved.y));
  physics.dispose();
});

test("a very large display delta never advances more than five fixed steps", async () => {
  const physics = await createPhysicsWorld();
  physics.launch({ yaw: 0, pitch: 0.48, speed: 7 });
  const observation = physics.step(2);
  assert.equal(observation.steps, 5);
  physics.dispose();
});

test("out-of-bounds is reported and reset restores the ready sample", async () => {
  const physics = await createPhysicsWorld();
  const ready = physics.getBallSample();
  physics.setBallTranslation({ x: 10, y: -2, z: 10 });
  assert.equal(physics.step(1 / 60).outOfBounds, true);
  physics.resetBall();
  assert.deepEqual(physics.getBallSample().position, ready.position);
  physics.dispose();
});

test("removing a known cup updates active cup ids", async () => {
  const physics = await createPhysicsWorld();
  physics.removeCup("cup-4");
  assert.equal(physics.getActiveCupIds().includes("cup-4"), false);
  assert.throws(() => physics.removeCup("missing"), /Unknown cup/);
  physics.dispose();
});
```

- [ ] **Step 2: Run the physics tests and verify failure**

Run:

```bash
node --test tests/physics-world.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement the fixed-step world**

Create `assets/js/game/physics-world.js` with:

```js
import RAPIER from "@dimforge/rapier3d-compat";
import { GAME_CONFIG } from "./config.js";
import { createRackPositions } from "./rack-layout.js";

const READY = Object.freeze({ x: 0, y: 0.92, z: 0.92 });
const PLAY_BOUNDS = Object.freeze({
  minX: -1.4, maxX: 1.4, minY: -0.4, maxY: 3, minZ: -2.3, maxZ: 1.8,
});

function addCupColliders(world, position) {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(position.x, position.y, position.z),
  );
  const wallRadius = 0.05;
  const segments = 12;
  for (let index = 0; index < segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const collider = RAPIER.ColliderDesc.cuboid(0.014, 0.055, 0.008)
      .setTranslation(
        Math.cos(angle) * wallRadius,
        0.055,
        Math.sin(angle) * wallRadius,
      )
      .setRotation({
        x: 0,
        y: Math.sin((-angle) / 2),
        z: 0,
        w: Math.cos((-angle) / 2),
      })
      .setFriction(0.35)
      .setRestitution(0.38);
    world.createCollider(collider, body);
  }
  world.createCollider(
    RAPIER.ColliderDesc.cylinder(0.006, 0.04)
      .setTranslation(0, 0.006, 0)
      .setFriction(0.45),
    body,
  );
  return body;
}

export async function createPhysicsWorld() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: GAME_CONFIG.physics.gravity, z: 0 });
  world.timestep = GAME_CONFIG.physics.timestep;

  const table = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0.72, -0.1),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(0.62, 0.035, 1.25)
      .setFriction(0.48)
      .setRestitution(0.55)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
    table,
  );

  const ballBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(READY.x, READY.y, READY.z)
      .setCcdEnabled(true)
      .setLinearDamping(0.12)
      .setAngularDamping(0.08),
  );
  world.createCollider(
    RAPIER.ColliderDesc.ball(GAME_CONFIG.physics.ballRadius)
      .setMass(GAME_CONFIG.physics.ballMass)
      .setFriction(0.38)
      .setRestitution(0.64)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
    ballBody,
  );
  ballBody.setEnabled(false);
  const eventQueue = new RAPIER.EventQueue(true);

  const cups = new Map(
    createRackPositions().map((position) => [
      position.id,
      { position, body: addCupColliders(world, position) },
    ]),
  );
  let accumulator = 0;

  const getBallSample = () => {
    const position = ballBody.translation();
    const velocity = ballBody.linvel();
    return {
      x: position.x,
      y: position.y,
      z: position.z,
      velocityY: velocity.y,
      position: { x: position.x, y: position.y, z: position.z },
      velocity: { x: velocity.x, y: velocity.y, z: velocity.z },
    };
  };

  return {
    launch({ yaw, pitch, speed }) {
      ballBody.setEnabled(true);
      ballBody.setLinvel({
        x: Math.sin(yaw) * Math.cos(pitch) * speed,
        y: Math.sin(pitch) * speed,
        z: -Math.cos(yaw) * Math.cos(pitch) * speed,
      }, true);
    },
    step(deltaSeconds) {
      accumulator = Math.min(
        accumulator + Math.max(0, deltaSeconds),
        GAME_CONFIG.physics.timestep * 5,
      );
      let steps = 0;
      while (accumulator >= GAME_CONFIG.physics.timestep && steps < 5) {
        world.step(eventQueue);
        accumulator -= GAME_CONFIG.physics.timestep;
        steps += 1;
      }
      const ball = getBallSample();
      let impactStrength = 0;
      eventQueue.drainCollisionEvents((_handle1, _handle2, started) => {
        if (!started) return;
        impactStrength = Math.max(
          impactStrength,
          Math.min(1, Math.hypot(
            ball.velocity.x,
            ball.velocity.y,
            ball.velocity.z,
          ) / 10),
        );
      });
      const outOfBounds =
        ball.x < PLAY_BOUNDS.minX || ball.x > PLAY_BOUNDS.maxX
        || ball.y < PLAY_BOUNDS.minY || ball.y > PLAY_BOUNDS.maxY
        || ball.z < PLAY_BOUNDS.minZ || ball.z > PLAY_BOUNDS.maxZ;
      return { ball, outOfBounds, impactStrength, steps };
    },
    resetBall() {
      ballBody.setEnabled(false);
      ballBody.setTranslation(READY, true);
      ballBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
      ballBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    },
    getBallSample,
    setBallTranslation(position) {
      ballBody.setTranslation(position, true);
    },
    getActiveCupIds() {
      return [...cups.keys()];
    },
    removeCup(cupId) {
      const cup = cups.get(cupId);
      if (!cup) throw new Error(`Unknown cup: ${cupId}`);
      world.removeRigidBody(cup.body);
      cups.delete(cupId);
    },
    dispose() {
      world.free();
    },
  };
}
```

- [ ] **Step 4: Run physics tests**

Run:

```bash
node --test tests/physics-world.test.mjs
npm test
```

Expected: PASS without leaked-handle warnings.

- [ ] **Step 5: Commit**

```bash
git add assets/js/game/physics-world.js tests/physics-world.test.mjs
git commit -m "feat: add Beer Pong rigid-body physics"
```

---

### Task 4: Normalize Input and Lifecycle Events

**Files:**
- Create: `assets/js/game/input-controller.js`
- Create: `assets/js/game/lifecycle-controller.js`
- Create: `tests/input-controller.test.mjs`
- Create: `tests/lifecycle-controller.test.mjs`

**Interfaces:**
- Consumes: semantic callback functions supplied by the runtime.
- Produces:
  - `createInputController(options): InputController`
  - `InputController.attach(): void`
  - `InputController.detach(): void`
  - `createLifecycleController(options): LifecycleController`
  - `LifecycleController.attach(): void`
  - `LifecycleController.detach(): void`
  - `LifecycleController.toggleManualPause(): void`

- [ ] **Step 1: Write failing input tests**

Create `tests/input-controller.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import { createInputController } from "../assets/js/game/input-controller.js";

const actions = () => {
  const values = [];
  return { values, emit: (action) => values.push(action) };
};

test("pointer drag emits bounded normalized aim deltas", () => {
  const sink = actions();
  const input = createInputController({ emit: sink.emit });
  input.handlePointerDown({ pointerId: 1, clientX: 100, clientY: 100 });
  input.handlePointerMove({
    pointerId: 1, clientX: 140, clientY: 80, preventDefault() {},
  });
  assert.deepEqual(sink.values[0], {
    type: "AIM_DELTA", yaw: 0.08, pitch: 0.04,
  });
});

test("power pointer has exclusive charge ownership", () => {
  const sink = actions();
  const input = createInputController({ emit: sink.emit });
  input.handleChargeStart({ pointerId: 7, preventDefault() {} });
  input.handleChargeStart({ pointerId: 8, preventDefault() {} });
  input.handleChargeEnd({ pointerId: 8, preventDefault() {} });
  input.handleChargeEnd({ pointerId: 7, preventDefault() {} });
  assert.deepEqual(sink.values, [
    { type: "START_CHARGE" },
    { type: "RELEASE_THROW" },
  ]);
});

test("space starts and releases a keyboard charge", () => {
  const sink = actions();
  const input = createInputController({ emit: sink.emit });
  input.handleKeyDown({ code: "Space", repeat: false, preventDefault() {} });
  input.handleKeyUp({ code: "Space", preventDefault() {} });
  assert.deepEqual(sink.values, [
    { type: "START_CHARGE" },
    { type: "RELEASE_THROW" },
  ]);
});
```

Create `tests/lifecycle-controller.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import { createLifecycleController } from "../assets/js/game/lifecycle-controller.js";

test("portrait and hidden states pause, then resume only when both clear", () => {
  const actions = [];
  const controller = createLifecycleController({
    emit: (action) => actions.push(action),
    isPortrait: () => true,
    isHidden: () => false,
  });
  controller.sync();
  assert.deepEqual(actions.pop(), { type: "PAUSE", reason: "portrait" });

  controller.setPortraitForTest(false);
  controller.setHiddenForTest(true);
  controller.sync();
  assert.deepEqual(actions.pop(), { type: "PAUSE", reason: "hidden" });

  controller.setHiddenForTest(false);
  controller.sync();
  assert.deepEqual(actions.pop(), { type: "RESUME" });
});

test("manual pause is not cleared by orientation sync", () => {
  const actions = [];
  const controller = createLifecycleController({
    emit: (action) => actions.push(action),
    isPortrait: () => false,
    isHidden: () => false,
  });
  controller.toggleManualPause();
  controller.sync();
  assert.deepEqual(actions.at(-1), { type: "PAUSE", reason: "manual" });
});

test("Escape toggles manual pause and context loss participates in arbitration", () => {
  const actions = [];
  const controller = createLifecycleController({
    emit: (action) => actions.push(action),
    isPortrait: () => false,
    isHidden: () => false,
  });
  controller.handleKeyDown({ code: "Escape", preventDefault() {} });
  assert.deepEqual(actions.at(-1), { type: "PAUSE", reason: "manual" });
  controller.handleKeyDown({ code: "Escape", preventDefault() {} });
  assert.deepEqual(actions.at(-1), { type: "RESUME" });
  controller.setContextLost(true);
  assert.deepEqual(actions.at(-1), { type: "PAUSE", reason: "context-lost" });
  controller.setContextLost(false);
  assert.deepEqual(actions.at(-1), { type: "RESUME" });
});
```

- [ ] **Step 2: Run tests and verify failure**

Run:

```bash
node --test tests/input-controller.test.mjs tests/lifecycle-controller.test.mjs
```

Expected: FAIL with module-not-found errors.

- [ ] **Step 3: Implement the normalized input controller**

Create `assets/js/game/input-controller.js`:

```js
const round = (value) => Math.round(value * 1000) / 1000;

export function createInputController({
  aimSurface,
  chargeButton,
  keyTarget = globalThis.window,
  emit,
} = {}) {
  let aimPointer = null;
  let chargePointer = null;
  let previous = null;
  let keyboardCharging = false;

  const handlePointerDown = ({ pointerId, clientX, clientY }) => {
    if (aimPointer !== null) return;
    aimPointer = pointerId;
    previous = { x: clientX, y: clientY };
  };
  const handlePointerMove = (event) => {
    if (event.pointerId !== aimPointer || !previous) return;
    event.preventDefault?.();
    const yaw = round((event.clientX - previous.x) * 0.002);
    const pitch = round((previous.y - event.clientY) * 0.002);
    previous = { x: event.clientX, y: event.clientY };
    emit({ type: "AIM_DELTA", yaw, pitch });
  };
  const handlePointerUp = ({ pointerId }) => {
    if (pointerId !== aimPointer) return;
    aimPointer = null;
    previous = null;
  };
  const handleChargeStart = (event) => {
    event.preventDefault?.();
    event.stopPropagation?.();
    if (chargePointer !== null) return;
    chargePointer = event.pointerId;
    emit({ type: "START_CHARGE" });
  };
  const handleChargeEnd = (event) => {
    event.preventDefault?.();
    event.stopPropagation?.();
    if (event.pointerId !== chargePointer) return;
    chargePointer = null;
    emit({ type: "RELEASE_THROW" });
  };
  const handleKeyDown = (event) => {
    if (event.code === "Space" && !event.repeat && !keyboardCharging) {
      event.preventDefault?.();
      keyboardCharging = true;
      emit({ type: "START_CHARGE" });
    }
  };
  const handleKeyUp = (event) => {
    if (event.code === "Space" && keyboardCharging) {
      event.preventDefault?.();
      keyboardCharging = false;
      emit({ type: "RELEASE_THROW" });
    }
  };

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleChargeStart,
    handleChargeEnd,
    handleKeyDown,
    handleKeyUp,
    attach() {
      aimSurface?.addEventListener("pointerdown", handlePointerDown);
      aimSurface?.addEventListener("pointermove", handlePointerMove);
      aimSurface?.addEventListener("pointerup", handlePointerUp);
      aimSurface?.addEventListener("pointercancel", handlePointerUp);
      chargeButton?.addEventListener("pointerdown", handleChargeStart);
      chargeButton?.addEventListener("pointerup", handleChargeEnd);
      chargeButton?.addEventListener("pointercancel", handleChargeEnd);
      keyTarget?.addEventListener("keydown", handleKeyDown);
      keyTarget?.addEventListener("keyup", handleKeyUp);
    },
    detach() {
      aimSurface?.removeEventListener("pointerdown", handlePointerDown);
      aimSurface?.removeEventListener("pointermove", handlePointerMove);
      aimSurface?.removeEventListener("pointerup", handlePointerUp);
      aimSurface?.removeEventListener("pointercancel", handlePointerUp);
      chargeButton?.removeEventListener("pointerdown", handleChargeStart);
      chargeButton?.removeEventListener("pointerup", handleChargeEnd);
      chargeButton?.removeEventListener("pointercancel", handleChargeEnd);
      keyTarget?.removeEventListener("keydown", handleKeyDown);
      keyTarget?.removeEventListener("keyup", handleKeyUp);
    },
  };
}
```

- [ ] **Step 4: Implement lifecycle arbitration**

Create `assets/js/game/lifecycle-controller.js`:

```js
export function createLifecycleController({
  emit,
  orientationTarget = globalThis.window,
  visibilityTarget = globalThis.document,
  keyTarget = globalThis.window,
  isPortrait = () =>
    matchMedia("(pointer: coarse) and (orientation: portrait)").matches,
  isHidden = () => Boolean(globalThis.document?.hidden),
} = {}) {
  let portraitOverride;
  let hiddenOverride;
  let manual = false;
  let contextLost = false;
  let lastReason = null;

  const portrait = () => portraitOverride ?? isPortrait();
  const hidden = () => hiddenOverride ?? isHidden();

  function sync() {
    const reason = manual
      ? "manual"
      : contextLost
        ? "context-lost"
        : portrait()
          ? "portrait"
          : hidden()
            ? "hidden"
            : null;
    if (reason === lastReason) return;
    lastReason = reason;
    emit(reason ? { type: "PAUSE", reason } : { type: "RESUME" });
  }

  const handleKeyDown = (event) => {
    if (event.code !== "Escape") return;
    event.preventDefault?.();
    manual = !manual;
    sync();
  };

  return {
    sync,
    handleKeyDown,
    toggleManualPause() {
      manual = !manual;
      sync();
    },
    attach() {
      orientationTarget?.addEventListener("resize", sync);
      orientationTarget?.addEventListener("orientationchange", sync);
      visibilityTarget?.addEventListener("visibilitychange", sync);
      keyTarget?.addEventListener("keydown", handleKeyDown);
      sync();
    },
    detach() {
      orientationTarget?.removeEventListener("resize", sync);
      orientationTarget?.removeEventListener("orientationchange", sync);
      visibilityTarget?.removeEventListener("visibilitychange", sync);
      keyTarget?.removeEventListener("keydown", handleKeyDown);
    },
    setPortraitForTest(value) {
      portraitOverride = value;
    },
    setHiddenForTest(value) {
      hiddenOverride = value;
    },
    setContextLost(value) {
      contextLost = Boolean(value);
      sync();
    },
  };
}
```

- [ ] **Step 5: Run tests and commit**

Run:

```bash
node --test tests/input-controller.test.mjs tests/lifecycle-controller.test.mjs
npm test
```

Expected: PASS.

Commit:

```bash
git add assets/js/game/input-controller.js assets/js/game/lifecycle-controller.js tests/input-controller.test.mjs tests/lifecycle-controller.test.mjs
git commit -m "feat: add mobile-first Beer Pong controls"
```

---

### Task 5: Build the Three.js Scene and Adaptive Quality Policy

**Files:**
- Create: `assets/js/game/quality.js`
- Create: `assets/js/game/scene-renderer.js`
- Create: `tests/quality.test.mjs`

**Interfaces:**
- Consumes:
  - `createRackPositions()`
  - ball and cup snapshots from `PhysicsWorld`
- Produces:
  - `selectInitialQuality(device): QualityProfile`
  - `nextQuality(profile, sustainedFrameMs): QualityProfile`
  - `createSceneRenderer(options): SceneRenderer`
  - `SceneRenderer.render(snapshot): void`
  - `SceneRenderer.resize(): void`
  - `SceneRenderer.removeCup(cupId): void`
  - `SceneRenderer.restoreCup(cupId): void`
  - `SceneRenderer.dispose(): void`

- [ ] **Step 1: Write failing quality tests**

Create `tests/quality.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import {
  QUALITY,
  nextQuality,
  selectInitialQuality,
} from "../assets/js/game/quality.js";

test("mobile begins with a capped pixel ratio and simple shadows", () => {
  assert.deepEqual(
    selectInitialQuality({ mobile: true, devicePixelRatio: 3 }),
    QUALITY.MEDIUM,
  );
  assert.equal(QUALITY.MEDIUM.pixelRatio, 1.25);
  assert.equal(QUALITY.MEDIUM.shadows, false);
});

test("desktop may begin high but slow frames degrade one level at a time", () => {
  const high = selectInitialQuality({ mobile: false, devicePixelRatio: 2 });
  assert.equal(high.name, "high");
  assert.equal(nextQuality(high, 24).name, "medium");
  assert.equal(nextQuality(QUALITY.MEDIUM, 24).name, "low");
  assert.equal(nextQuality(QUALITY.LOW, 24).name, "low");
});

test("healthy frames never increase quality automatically", () => {
  assert.equal(nextQuality(QUALITY.MEDIUM, 14), QUALITY.MEDIUM);
});
```

- [ ] **Step 2: Run the quality test and verify failure**

Run:

```bash
node --test tests/quality.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement the quality policy**

Create `assets/js/game/quality.js`:

```js
export const QUALITY = Object.freeze({
  LOW: Object.freeze({
    name: "low", pixelRatio: 1, shadows: false, antialias: false, roomDetail: 0,
  }),
  MEDIUM: Object.freeze({
    name: "medium", pixelRatio: 1.25, shadows: false, antialias: true, roomDetail: 1,
  }),
  HIGH: Object.freeze({
    name: "high", pixelRatio: 1.75, shadows: true, antialias: true, roomDetail: 2,
  }),
});

export function selectInitialQuality({ mobile, devicePixelRatio }) {
  if (mobile) return QUALITY.MEDIUM;
  return devicePixelRatio > 1 ? QUALITY.HIGH : QUALITY.MEDIUM;
}

export function nextQuality(profile, sustainedFrameMs) {
  if (sustainedFrameMs <= 20) return profile;
  if (profile.name === "high") return QUALITY.MEDIUM;
  return QUALITY.LOW;
}
```

- [ ] **Step 4: Implement the original bar renderer**

Create `assets/js/game/scene-renderer.js`. The implementation must:

```js
import * as THREE from "three";
import { createRackPositions } from "./rack-layout.js";

export function createSceneRenderer({
  canvas,
  host,
  quality,
  reducedMotion = false,
}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality.antialias,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.shadowMap.enabled = quality.shadows;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x241f1a);
  scene.fog = new THREE.Fog(0x241f1a, 3.2, 7.5);

  const camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.02, 20);
  camera.position.set(0, 1.16, 1.55);
  camera.lookAt(0, 0.84, -0.7);

  scene.add(new THREE.HemisphereLight(0xd8c5a2, 0x292520, 1.8));
  const key = new THREE.DirectionalLight(0xffd39a, 2.4);
  key.position.set(-1.4, 2.6, 1.1);
  key.castShadow = quality.shadows;
  scene.add(key);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 7),
    new THREE.MeshStandardMaterial({ color: 0x77716a, roughness: 0.94 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = quality.shadows;
  scene.add(floor);

  const table = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.07, 2.5),
    new THREE.MeshStandardMaterial({
      color: 0x6f2c1f,
      roughness: 0.64,
      metalness: 0.03,
    }),
  );
  table.position.set(0, 0.72, -0.1);
  table.castShadow = quality.shadows;
  table.receiveShadow = quality.shadows;
  scene.add(table);

  const wallMaterial = new THREE.MeshStandardMaterial({
    color: 0x40372f, roughness: 0.92,
  });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(7, 3, 0.1), wallMaterial);
  backWall.position.set(0, 1.5, -3);
  scene.add(backWall);

  const sofaMaterial = new THREE.MeshStandardMaterial({
    color: 0x60767a, roughness: 0.88,
  });
  for (const x of [-1.45, 1.45]) {
    const sofa = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 0.55), sofaMaterial);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.8, 0.22), sofaMaterial);
    back.position.set(0, 0.38, -0.22);
    sofa.add(seat, back);
    sofa.position.set(x, 0.31, -0.65);
    sofa.rotation.y = x < 0 ? -0.2 : 0.2;
    scene.add(sofa);
  }

  if (quality.roomDetail > 0) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.75, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x2b1812, roughness: 0.8 }),
    );
    bar.position.set(0, 0.45, -2.55);
    scene.add(bar);
  }

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.48 }),
  );
  ball.castShadow = quality.shadows;
  scene.add(ball);

  const aimGuide = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({
      color: 0xf2c06a,
      transparent: true,
      opacity: 0.72,
    }),
  );
  scene.add(aimGuide);

  function updateAimGuide(aim) {
    const speed = 7.4;
    const velocity = {
      x: Math.sin(aim.yaw) * Math.cos(aim.pitch) * speed,
      y: Math.sin(aim.pitch) * speed,
      z: -Math.cos(aim.yaw) * Math.cos(aim.pitch) * speed,
    };
    const points = Array.from({ length: 18 }, (_, index) => {
      const time = index * 0.055;
      return new THREE.Vector3(
        velocity.x * time,
        0.92 + velocity.y * time - 4.905 * time * time,
        0.92 + velocity.z * time,
      );
    });
    aimGuide.geometry.dispose();
    aimGuide.geometry = new THREE.BufferGeometry().setFromPoints(points);
  }

  const cupMeshes = new Map();
  const cupMaterial = new THREE.MeshStandardMaterial({
    color: 0xc93029, roughness: 0.55, side: THREE.DoubleSide,
  });
  for (const position of createRackPositions()) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.04, 0.11, 20, 1, true),
      cupMaterial,
    );
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.052, 0.004, 8, 24),
      cupMaterial,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.055;
    group.add(body, rim);
    group.position.set(position.x, position.y + 0.055, position.z);
    group.userData.homeY = group.position.y;
    cupMeshes.set(position.id, group);
    scene.add(group);
  }

  function resize() {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  return {
    render({ ball: ballSample, aim, phase, elapsedSeconds = 0 }) {
      ball.position.set(
        ballSample.position.x,
        ballSample.position.y,
        ballSample.position.z,
      );
      aimGuide.visible = ["ready", "aiming", "charging"].includes(phase);
      if (aimGuide.visible) updateAimGuide(aim);
      if (!reducedMotion) {
        const followX = ballSample.position.z < 0.85
          ? ballSample.position.x * 0.08
          : Math.sin(aim.yaw) * 0.03;
        camera.position.x += (
          followX - camera.position.x
        ) * Math.min(1, elapsedSeconds * 4);
        camera.lookAt(
          ballSample.position.x * 0.08,
          0.84 + Math.max(0, ballSample.position.y - 0.84) * 0.05,
          -0.7,
        );
      }
      const now = performance.now();
      for (const cup of cupMeshes.values()) {
        if (cup.userData.sinkStarted === undefined) continue;
        const progress = Math.min(1, (now - cup.userData.sinkStarted) / 450);
        cup.position.y = cup.userData.homeY - progress * progress * 0.15;
        cup.scale.setScalar(1 + Math.sin(progress * Math.PI) * 0.08);
        if (progress === 1) cup.visible = false;
      }
      renderer.render(scene, camera);
    },
    resize,
    removeCup(cupId) {
      const mesh = cupMeshes.get(cupId);
      if (!mesh) return;
      if (reducedMotion) {
        mesh.visible = false;
      } else {
        mesh.userData.sinkStarted = performance.now();
      }
    },
    restoreCup(cupId) {
      const mesh = cupMeshes.get(cupId);
      if (!mesh) return;
      mesh.visible = true;
      mesh.position.y = mesh.userData.homeY;
      mesh.scale.setScalar(1);
      delete mesh.userData.sinkStarted;
    },
    applyQuality(next) {
      renderer.setPixelRatio(next.pixelRatio);
      renderer.shadowMap.enabled = next.shadows;
      resize();
    },
    dispose() {
      renderer.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) {
          object.material.forEach((material) => material.dispose());
        } else {
          object.material?.dispose?.();
        }
      });
    },
  };
}
```

Do not import, download, or recreate source-game assets. Keep the first pass to the specified original geometry; visual tuning belongs in the browser verification task.

- [ ] **Step 5: Run tests and prove the renderer bundles**

Run:

```bash
node --test tests/quality.test.mjs
npx esbuild assets/js/game/scene-renderer.js --bundle --format=esm --platform=browser --outfile=/tmp/beer-pong-scene-check.js
npm test
```

Expected: quality tests PASS and esbuild exits 0 without unresolved imports.

- [ ] **Step 6: Commit**

```bash
git add assets/js/game/quality.js assets/js/game/scene-renderer.js tests/quality.test.mjs
git commit -m "feat: add adaptive Three.js bar scene"
```

---

### Task 6: Add HUD, Audio, Haptics, and Accessible Feedback

**Files:**
- Create: `assets/js/game/effects.js`
- Create: `assets/js/game/hud.js`
- Create: `tests/effects.test.mjs`

**Interfaces:**
- Consumes: immutable `GameState` snapshots and injected DOM/audio/haptic capabilities.
- Produces:
  - `createEffects(options): Effects`
  - `Effects.playImpact(strength): void`
  - `Effects.playSink(): void`
  - `Effects.setMuted(muted): void`
  - `Effects.setHapticsEnabled(enabled): void`
  - `createHud(elements): Hud`
  - `Hud.render(state): void`
  - `Hud.bind(actions): void`
  - `Hud.destroy(): void`

- [ ] **Step 1: Write failing effects tests**

Create `tests/effects.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import { createEffects } from "../assets/js/game/effects.js";

test("muting silences tones without disabling haptics", () => {
  const tones = [];
  const vibrations = [];
  const effects = createEffects({
    tone: (...args) => tones.push(args),
    vibrate: (pattern) => vibrations.push(pattern),
  });
  effects.setMuted(true);
  effects.playImpact(0.8);
  effects.playSink();
  assert.deepEqual(tones, []);
  assert.deepEqual(vibrations, [12, [18, 35, 28]]);
});

test("haptics can be disabled without muting sound", () => {
  const tones = [];
  const vibrations = [];
  const effects = createEffects({
    tone: (...args) => tones.push(args),
    vibrate: (pattern) => vibrations.push(pattern),
  });
  effects.setHapticsEnabled(false);
  effects.playImpact(0.8);
  assert.equal(tones.length, 1);
  assert.deepEqual(vibrations, []);
});

test("impact is proportional and sink has a distinct cue", () => {
  const tones = [];
  const vibrations = [];
  const effects = createEffects({
    tone: (...args) => tones.push(args),
    vibrate: (pattern) => vibrations.push(pattern),
  });
  effects.playImpact(0.8);
  effects.playSink();
  assert.equal(tones.length, 2);
  assert.deepEqual(vibrations, [12, [18, 35, 28]]);
});
```

- [ ] **Step 2: Run the effects test and verify failure**

Run:

```bash
node --test tests/effects.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement programmatic effects**

Create `assets/js/game/effects.js`:

```js
function browserTone(frequency, durationMs, gainValue) {
  const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AudioContext) return;
  const context = browserTone.context ??= new AudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(gainValue, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    context.currentTime + durationMs / 1000,
  );
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + durationMs / 1000);
}

export function createEffects({
  tone = browserTone,
  vibrate = (pattern) => globalThis.navigator?.vibrate?.(pattern),
} = {}) {
  let muted = false;
  let hapticsEnabled = true;
  return {
    setMuted(value) {
      muted = Boolean(value);
    },
    setHapticsEnabled(value) {
      hapticsEnabled = Boolean(value);
    },
    playImpact(strength) {
      const normalized = Math.min(1, Math.max(0, strength));
      if (!muted) {
        tone(180 + normalized * 90, 55, 0.025 + normalized * 0.025);
      }
      if (hapticsEnabled) vibrate(12);
    },
    playSink() {
      if (!muted) tone(520, 180, 0.065);
      if (hapticsEnabled) vibrate([18, 35, 28]);
    },
  };
}
```

- [ ] **Step 4: Implement the semantic HUD**

Create `assets/js/game/hud.js`:

```js
import { PHASES } from "./game-state.js";

export function createHud({
  cups,
  throws,
  accuracy,
  power,
  status,
  rotateOverlay,
  pauseOverlay,
  resultDialog,
  resultText,
  chargeButton,
  pauseButton,
  resetButton,
  muteButton,
  hapticsButton,
}) {
  let listeners = [];
  let muted = false;

  return {
    bind({ onPause, onReset, onMute, onHaptics }) {
      const bind = (element, type, handler) => {
        element?.addEventListener(type, handler);
        listeners.push(() => element?.removeEventListener(type, handler));
      };
      bind(pauseButton, "click", onPause);
      bind(resetButton, "click", onReset);
      bind(muteButton, "click", () => {
        muted = !muted;
        muteButton.setAttribute("aria-pressed", String(muted));
        muteButton.textContent = muted ? "Sound off" : "Sound on";
        onMute(muted);
      });
      let hapticsEnabled = true;
      bind(hapticsButton, "click", () => {
        hapticsEnabled = !hapticsEnabled;
        hapticsButton.setAttribute("aria-pressed", String(!hapticsEnabled));
        hapticsButton.textContent = hapticsEnabled ? "Vibration on" : "Vibration off";
        onHaptics(hapticsEnabled);
      });
    },
    render(state) {
      const total = state.remainingCupIds.length;
      const hitRate = state.throws
        ? Math.round((state.sinks / state.throws) * 100)
        : 0;
      cups.textContent = String(total);
      throws.textContent = String(state.throws);
      accuracy.textContent = `${hitRate}%`;
      power.style.setProperty("--power", String(state.charge));
      power.setAttribute("aria-valuenow", String(Math.round(state.charge * 100)));
      chargeButton.disabled = ![
        PHASES.READY,
        PHASES.AIMING,
        PHASES.CHARGING,
      ].includes(state.phase);
      rotateOverlay.hidden = state.pauseReason !== "portrait";
      pauseOverlay.hidden = state.phase !== PHASES.PAUSED || state.pauseReason === "portrait";
      resultDialog.hidden = state.phase !== PHASES.RACK_CLEARED;
      if (state.phase === PHASES.RACK_CLEARED) {
        resultText.textContent =
          `Rack cleared in ${state.throws} throws with ${hitRate}% accuracy.`;
      }
      status.textContent = state.lastResult === "sink"
        ? "Cup sunk"
        : state.lastResult === "miss"
          ? "Miss — ready for the next throw"
          : state.phase.replaceAll("-", " ");
    },
    destroy() {
      listeners.forEach((remove) => remove());
      listeners = [];
    },
  };
}
```

- [ ] **Step 5: Run tests and bundle checks**

Run:

```bash
node --test tests/effects.test.mjs
npx esbuild assets/js/game/hud.js --bundle --format=esm --platform=browser --outfile=/tmp/beer-pong-hud-check.js
npm test
```

Expected: PASS and both modules bundle without unresolved globals.

- [ ] **Step 6: Commit**

```bash
git add assets/js/game/effects.js assets/js/game/hud.js tests/effects.test.mjs
git commit -m "feat: add Beer Pong game feedback"
```

---

### Task 7: Compose the Runtime and Build the Browser Bundle

**Files:**
- Create: `assets/js/game/main.js`
- Create: `assets/dist/beer-pong-game.js`
- Create: `assets/dist/beer-pong-game.js.map`

**Interfaces:**
- Consumes all modules from Tasks 1–6 and DOM hooks defined in Task 8.
- Produces:
  - `window.BeerPongGame.mount(host): Promise<GameRuntime>`
  - `GameRuntime.destroy(): void`

- [ ] **Step 1: Create the runtime entry**

Create `assets/js/game/main.js` with this composition contract:

```js
import { createEffects } from "./effects.js";
import { reduceGame, createInitialGameState, PHASES } from "./game-state.js";
import { createHud } from "./hud.js";
import { createInputController } from "./input-controller.js";
import { createLifecycleController } from "./lifecycle-controller.js";
import { createPhysicsWorld } from "./physics-world.js";
import { QUALITY, nextQuality, selectInitialQuality } from "./quality.js";
import { createRackPositions } from "./rack-layout.js";
import { createSceneRenderer } from "./scene-renderer.js";
import { createSinkTracker } from "./sink-detector.js";

async function mount(host) {
  if (!host) throw new Error("Game host is required.");
  const query = (selector) => host.querySelector(selector);
  const canvas = query("[data-game-canvas]");
  const stage = query("[data-game-stage]");
  if (!canvas || !stage) throw new Error("Game canvas and stage are required.");

  const physics = await createPhysicsWorld();
  let state = createInitialGameState();
  let running = true;
  let previousTime = performance.now();
  let flightStartedAt = 0;
  let chargeStartedAt = 0;
  let frameSamples = [];
  let quality = selectInitialQuality({
    mobile: matchMedia("(pointer: coarse)").matches,
    devicePixelRatio: window.devicePixelRatio || 1,
  });

  const renderer = createSceneRenderer({
    canvas,
    host: stage,
    quality,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
  const effects = createEffects();
  const cups = createRackPositions().map((cup) => ({
    ...cup,
    y: cup.y + 0.11,
    innerRadius: 0.043,
  }));
  const sinkTracker = createSinkTracker(cups);
  const hud = createHud({
    cups: query("[data-cups-left]"),
    throws: query("[data-throws]"),
    accuracy: query("[data-accuracy]"),
    power: query("[data-power]"),
    status: query("[data-game-live-status]"),
    rotateOverlay: query("[data-rotate-overlay]"),
    pauseOverlay: query("[data-pause-overlay]"),
    resultDialog: query("[data-result]"),
    resultText: query("[data-result-text]"),
    chargeButton: query("[data-charge]"),
    pauseButton: query("[data-pause]"),
    resetButton: query("[data-reset]"),
    muteButton: query("[data-mute]"),
    hapticsButton: query("[data-haptics]"),
  });

  const commit = (action) => {
    const previous = state;
    state = reduceGame(state, action);
    if (action.type === "START_CHARGE" && state !== previous) {
      chargeStartedAt = performance.now();
    }
    if (action.type === "RELEASE_THROW" && state !== previous) {
      flightStartedAt = performance.now();
      physics.launch({ ...state.aim, speed: state.launchSpeed });
    }
    if (action.type === "RESET_RACK") {
      running = false;
      physics.dispose();
      location.reload();
      return;
    }
    hud.render(state);
  };

  const input = createInputController({
    aimSurface: stage,
    chargeButton: query("[data-charge]"),
    emit: commit,
  });
  const lifecycle = createLifecycleController({ emit: commit });
  const onContextLost = (event) => {
    event.preventDefault();
    lifecycle.setContextLost(true);
  };
  const onContextRestored = () => {
    renderer.resize();
    lifecycle.setContextLost(false);
  };
  hud.bind({
    onPause: () => lifecycle.toggleManualPause(),
    onReset: () => commit({ type: "RESET_RACK" }),
    onMute: (muted) => effects.setMuted(muted),
    onHaptics: (enabled) => effects.setHapticsEnabled(enabled),
  });

  const resize = () => renderer.resize();
  window.addEventListener("resize", resize);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  input.attach();
  lifecycle.attach();
  renderer.resize();
  hud.render(state);

  function frame(now) {
    if (!running) return;
    const delta = Math.min((now - previousTime) / 1000, 0.1);
    previousTime = now;

    if (state.phase === PHASES.CHARGING) {
      const cycle = ((now - chargeStartedAt) % 1_500) / 1_500;
      commit({ type: "SET_CHARGE", charge: cycle <= 0.5 ? cycle * 2 : (1 - cycle) * 2 });
    }

    let observation = {
      ball: physics.getBallSample(),
      outOfBounds: false,
      impactStrength: 0,
      steps: 0,
    };
    if (state.phase === PHASES.BALL_IN_FLIGHT) {
      observation = physics.step(delta);
      if (observation.impactStrength >= 0.25) {
        effects.playImpact(observation.impactStrength);
      }
      const sunkCupId = sinkTracker.sample(observation.ball, now);
      const timedOut = now - flightStartedAt >= 8_000;
      const speed = Math.hypot(
        observation.ball.velocity.x,
        observation.ball.velocity.y,
        observation.ball.velocity.z,
      );
      const settled = now - flightStartedAt > 800 && speed < 0.08;
      if (sunkCupId || observation.outOfBounds || timedOut || settled) {
        commit({ type: "BEGIN_RESOLUTION" });
        if (sunkCupId) {
          physics.removeCup(sunkCupId);
          renderer.removeCup(sunkCupId);
          sinkTracker.removeCup(sunkCupId);
          effects.playSink();
          commit({ type: "RESOLVE_SINK", cupId: sunkCupId });
        } else {
          commit({ type: "RESOLVE_MISS" });
        }
        physics.resetBall();
      }
    }

    frameSamples.push(delta * 1_000);
    if (frameSamples.length === 180) {
      const mean = frameSamples.reduce((sum, value) => sum + value, 0) / frameSamples.length;
      const candidate = nextQuality(quality, mean);
      if (candidate !== quality) {
        quality = candidate;
        renderer.applyQuality(quality);
      }
      frameSamples = [];
    }
    renderer.render({
      ball: observation.ball,
      aim: state.aim,
      phase: state.phase,
      elapsedSeconds: delta,
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    destroy() {
      running = false;
      input.detach();
      lifecycle.detach();
      hud.destroy();
      physics.dispose();
      renderer.dispose();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
    },
  };
}

globalThis.BeerPongGame = Object.freeze({ mount });
```

During implementation, correct only concrete API mismatches revealed by tests or the locked library versions. Keep the exported `BeerPongGame.mount(host)` contract unchanged.

- [ ] **Step 2: Build the production bundle**

Run:

```bash
npm run build
```

Expected: esbuild exits 0 and creates:

```text
assets/dist/beer-pong-game.js
assets/dist/beer-pong-game.js.map
```

- [ ] **Step 3: Verify the bundle exposes one runtime global**

Run:

```bash
node -e "const fs=require('node:fs');const s=fs.readFileSync('assets/dist/beer-pong-game.js','utf8');if(!s.includes('BeerPongGame'))process.exit(1)"
```

Expected: exit code 0.

- [ ] **Step 4: Run the complete test suite**

Run:

```bash
npm test
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add assets/js/game/main.js assets/dist/beer-pong-game.js assets/dist/beer-pong-game.js.map
git commit -m "feat: compose Beer Pong WebGL runtime"
```

---

### Task 8: Replace the Iframe and Integrate the Local Game Shell

**Files:**
- Modify: `index.html`
- Modify: `assets/css/site.css`
- Modify: `assets/js/site.js`
- Modify: `assets/js/game-shell.js`
- Modify: `tests/game-shell.test.mjs`
- Modify: `tests/content.test.mjs`
- Modify: `about.html`
- Modify: `privacy.html`

**Interfaces:**
- Consumes: `window.BeerPongGame.mount(host)`.
- Produces:
  - local-game DOM hooks from `index.html`
  - `createGameShellController(options): GameShellController`
  - preserved menu, card, fullscreen, SEO, analytics, and legal-page behavior.

- [ ] **Step 1: Replace iframe assertions with failing local-game assertions**

In `tests/content.test.mjs`, replace the iframe assertions in the first test with:

```js
assert.match(html, /<canvas[^>]+data-game-canvas[^>]+aria-label="Beer Pong throwing game"/s);
assert.match(html, /<script defer src="assets\/dist\/beer-pong-game\.js"><\/script>/);
assert.match(html, /data-charge/);
assert.match(html, /data-rotate-overlay/);
assert.match(html, /data-result/);
assert.doesNotMatch(html, /<iframe[^>]+(?:miniplay|itch\.zone)/s);
assert.doesNotMatch(html, /www\.miniplay\.com\/embed\/beer-pong/);
```

In the progressive-enhancement test, remove the Miniplay-toolbar assertions and add:

```js
assert.match(css, /\.game-canvas/);
assert.match(css, /\.game-hud/);
assert.match(css, /\.game-rotate/);
assert.match(css, /env\(safe-area-inset-right\)/);
assert.match(script, /BeerPongGame/);
```

Add:

```js
test("site copy describes the local game and third-party source truthfully", async () => {
  const [home, about, privacy] = await Promise.all([
    read("index.html"),
    read("about.html"),
    read("privacy.html"),
  ]);
  assert.doesNotMatch(home, /Miniplay's official embedded player/i);
  assert.doesNotMatch(about, /embedded player/i);
  assert.doesNotMatch(privacy, /embedded third-party game/i);
  assert.match(about, /original WebGL throwing game/i);
  assert.match(privacy, /game settings remain on this device/i);
});
```

- [ ] **Step 2: Rewrite the shell tests for local runtime behavior**

Replace `tests/game-shell.test.mjs` with:

```js
import assert from "node:assert/strict";
import test from "node:test";
import { createGameShellController } from "../assets/js/game-shell.js";

function fixture({ mount, requestFullscreen } = {}) {
  const host = { requestFullscreen };
  const status = { textContent: "" };
  const fallback = { hidden: true };
  const loading = { hidden: false };
  const retryButton = { hidden: true };
  const fullscreenButton = { hidden: false };
  const controller = createGameShellController({
    host,
    status,
    fallback,
    loading,
    retryButton,
    fullscreenButton,
    mount: mount ?? (async () => ({ destroy() {} })),
    fullscreenEnabled: true,
  });
  return {
    controller,
    host,
    status,
    fallback,
    loading,
    retryButton,
    fullscreenButton,
  };
}

test("successful local mount reports ready", async () => {
  const view = fixture();
  assert.equal(await view.controller.start(), true);
  assert.equal(view.status.textContent, "Live / Practice");
  assert.equal(view.fallback.hidden, true);
  assert.equal(view.loading.hidden, true);
});

test("mount failure shows retry and preserves the page", async () => {
  const view = fixture({ mount: async () => { throw new Error("WebGL unavailable"); } });
  assert.equal(await view.controller.start(), false);
  assert.match(view.status.textContent, /could not start/i);
  assert.equal(view.fallback.hidden, false);
  assert.equal(view.loading.hidden, true);
  assert.equal(view.retryButton.hidden, false);
});

test("fullscreen reports supported and unsupported states", async () => {
  const supported = fixture({ requestFullscreen: async () => {} });
  assert.equal(await supported.controller.enterFullscreen(), true);
  const unsupported = fixture();
  assert.equal(await unsupported.controller.enterFullscreen(), false);
});
```

- [ ] **Step 3: Run the integration contract tests and verify failure**

Run:

```bash
node --test tests/content.test.mjs tests/game-shell.test.mjs
```

Expected: FAIL because the homepage still has an iframe and the shell still expects an iframe load event.

- [ ] **Step 4: Replace the homepage game shell markup**

In `index.html`, add the bundle before `assets/js/site.js`:

```html
<script defer src="assets/dist/beer-pong-game.js"></script>
<script type="module" src="assets/js/site.js"></script>
```

Replace the current `.game-shell` contents with:

```html
<div class="game-shell" data-game-shell>
  <div class="game-stage" data-game-stage>
    <canvas
      class="game-canvas"
      data-game-canvas
      aria-label="Beer Pong throwing game"
      aria-describedby="game-controls-help"></canvas>
    <div class="game-hud">
      <div class="game-metrics" aria-label="Current game statistics">
        <span>Cups <strong data-cups-left>10</strong></span>
        <span>Throws <strong data-throws>0</strong></span>
        <span>Accuracy <strong data-accuracy>0%</strong></span>
      </div>
      <div
        class="power-meter"
        data-power
        role="progressbar"
        aria-label="Throw power"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow="0"><i></i></div>
      <div class="game-actions">
        <button type="button" data-pause>Pause</button>
        <button type="button" data-mute aria-pressed="false">Sound on</button>
        <button type="button" data-haptics aria-pressed="false">Vibration on</button>
      </div>
      <button class="charge-button" type="button" data-charge>
        Hold to charge
      </button>
    </div>
    <div class="game-rotate" data-rotate-overlay hidden>
      <strong>Rotate your phone</strong>
      <span>Beer Pong plays in landscape.</span>
    </div>
    <div class="game-pause" data-pause-overlay hidden>
      <strong>Paused</strong>
      <span>Press Pause again to resume.</span>
    </div>
    <div class="game-result" data-result hidden>
      <strong>Rack cleared</strong>
      <p data-result-text></p>
      <button type="button" data-reset>Play again</button>
    </div>
    <p class="game-sr-status" data-game-live-status role="status" aria-live="polite">
      Loading game
    </p>
  </div>
  <div class="game-load" data-game-load>
    <span>Preparing table and physics…</span>
  </div>
  <div class="game-fallback" data-game-fallback hidden>
    <p>This device could not start the WebGL game.</p>
    <button type="button" data-game-retry hidden>Try again</button>
    <a href="https://splashingspray.itch.io/beer-pong">Open the source game on itch.io</a>
  </div>
</div>
<p id="game-controls-help" class="visually-hidden">
  In landscape, drag the game view to aim. Hold and release the power button
  to throw. On a computer, drag with the mouse and hold Space to charge.
</p>
```

Change the visible FAQ answer and JSON-LD answer for downloading to:

```text
No. This original WebGL throwing game runs directly on this website in a supported browser.
```

- [ ] **Step 5: Implement the local shell controller**

Replace `assets/js/game-shell.js` with:

```js
export function createGameShellController({
  host,
  status,
  fallback,
  loading,
  retryButton,
  fullscreenButton,
  mount,
  fullscreenEnabled = Boolean(globalThis.document?.fullscreenEnabled),
}) {
  let runtime = null;

  async function start() {
    fullscreenButton.hidden =
      !fullscreenEnabled || typeof host.requestFullscreen !== "function";
    status.textContent = "Loading local WebGL game…";
    loading.hidden = false;
    fallback.hidden = true;
    retryButton.hidden = true;
    try {
      runtime?.destroy?.();
      runtime = await mount(host);
      status.textContent = "Live / Practice";
      loading.hidden = true;
      return true;
    } catch {
      status.textContent = "The game could not start on this device.";
      loading.hidden = true;
      fallback.hidden = false;
      retryButton.hidden = false;
      return false;
    }
  }

  async function enterFullscreen() {
    if (!fullscreenEnabled || typeof host.requestFullscreen !== "function") {
      return false;
    }
    await host.requestFullscreen();
    return true;
  }

  return {
    start,
    enterFullscreen,
    destroy() {
      runtime?.destroy?.();
      runtime = null;
    },
  };
}
```

- [ ] **Step 6: Wire the shell from the site initializer**

Replace `setupGameShell` in `assets/js/site.js` with:

```js
function setupGameShell({
  shell,
  status,
  fallback,
  loading,
  retryButton,
  fullscreenButton,
}) {
  if (!shell || !status || !fallback || !loading || !retryButton || !fullscreenButton) return;

  const controller = createGameShellController({
    host: shell,
    status,
    fallback,
    loading,
    retryButton,
    fullscreenButton,
    mount: (host) => globalThis.BeerPongGame.mount(host),
  });

  controller.start();
  retryButton.addEventListener("click", () => controller.start());
  fullscreenButton.addEventListener("click", async () => {
    try {
      await controller.enterFullscreen();
    } catch {
      status.textContent = "Fullscreen is unavailable in this browser.";
    }
  });
}
```

Replace the `setupGameShell` call arguments with:

```js
setupGameShell({
  shell: document.querySelector("[data-game-shell]"),
  status: document.querySelector("[data-game-status]"),
  fallback: document.querySelector("[data-game-fallback]"),
  loading: document.querySelector("[data-game-load]"),
  retryButton: document.querySelector("[data-game-retry]"),
  fullscreenButton: document.querySelector("[data-fullscreen]"),
});
```

- [ ] **Step 7: Replace iframe CSS with canvas and HUD CSS**

Remove `.game-shell iframe`, Miniplay toolbar compensation, and fullscreen iframe rules from `assets/css/site.css`. Add:

```css
.game-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  min-height: 260px;
  overflow: hidden;
  background: #211c18;
}

.game-canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}

.game-hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
  color: #fff8e7;
  font: 700 0.75rem/1.2 system-ui, sans-serif;
}

.game-metrics,
.game-actions {
  position: absolute;
  top: max(0.75rem, env(safe-area-inset-top));
  display: flex;
  gap: 0.45rem;
}

.game-metrics {
  left: max(0.75rem, env(safe-area-inset-left));
}

.game-actions {
  right: max(0.75rem, env(safe-area-inset-right));
  pointer-events: auto;
}

.game-metrics span,
.game-actions button {
  border: 1px solid rgb(255 248 231 / 24%);
  background: rgb(22 17 13 / 72%);
  color: inherit;
  padding: 0.5rem 0.65rem;
}

.power-meter {
  --power: 0;
  position: absolute;
  right: max(1rem, env(safe-area-inset-right));
  bottom: calc(5.3rem + env(safe-area-inset-bottom));
  width: 1rem;
  height: min(42%, 12rem);
  border: 2px solid #e1a64f;
  background: rgb(18 14 10 / 68%);
}

.power-meter i {
  position: absolute;
  inset: auto 2px 2px;
  height: calc(var(--power) * (100% - 4px));
  background: linear-gradient(#ffe08b, #df7b24);
}

.charge-button {
  position: absolute;
  right: max(1rem, env(safe-area-inset-right));
  bottom: max(1rem, env(safe-area-inset-bottom));
  min-width: 8.5rem;
  min-height: 3.5rem;
  border: 1px solid #f2c06a;
  background: #c95c23;
  color: #fff8e7;
  font: inherit;
  pointer-events: auto;
  touch-action: none;
}

.game-rotate,
.game-pause,
.game-result,
.game-load,
.game-fallback {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: grid;
  place-content: center;
  gap: 0.65rem;
  padding: 2rem;
  text-align: center;
  color: #fff8e7;
  background: rgb(20 16 13 / 88%);
}

.game-rotate[hidden],
.game-pause[hidden],
.game-result[hidden],
.game-load[hidden],
.game-fallback[hidden] {
  display: none;
}

.game-sr-status,
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.game-shell:fullscreen {
  width: 100vw;
  height: 100vh;
  background: #171310;
}

.game-shell:fullscreen .game-stage {
  width: 100%;
  height: 100%;
  min-height: 0;
  aspect-ratio: auto;
}

@media (orientation: portrait) and (pointer: coarse) {
  .game-stage {
    min-height: 62vh;
  }
}

@media (max-height: 420px) and (orientation: landscape) {
  .game-status {
    min-height: 2.5rem;
  }

  .game-metrics span {
    padding: 0.35rem 0.45rem;
  }

  .charge-button {
    min-width: 7.5rem;
    min-height: 3rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .game-canvas,
  .power-meter i {
    transition: none;
  }
}
```

Keep the existing shell border, status bar, page spacing, focus-visible rules, and site palette.

- [ ] **Step 8: Correct About and Privacy copy**

In `about.html`, replace embedded-player wording with:

```html
<p>The playable experience is an original WebGL throwing game built for this website. It is inspired by the familiar first-person Beer Pong format while using independently created code, geometry, materials, interface, and sound effects.</p>
<p>The linked SplashingSpray title is the gameplay reference and remains available on itch.io. This website is not affiliated with or endorsed by its creators.</p>
```

In `privacy.html`, remove the embedded-game third-party-cookie paragraph and add:

```html
<p>The game runs locally in your browser. Current-rack statistics are held in memory, and game settings remain on this device. The game does not create an account or send scores to this website's server.</p>
<p>Google Analytics and Microsoft Clarity remain the third-party analytics services used by this website. Their behavior is described in the analytics section below.</p>
```

- [ ] **Step 9: Run tests and rebuild**

Run:

```bash
npm run build
npm test
git diff --check
```

Expected: build and all tests PASS; no whitespace errors.

- [ ] **Step 10: Commit**

```bash
git add index.html about.html privacy.html assets/css/site.css assets/js/site.js assets/js/game-shell.js assets/dist/beer-pong-game.js assets/dist/beer-pong-game.js.map tests/game-shell.test.mjs tests/content.test.mjs
git commit -m "feat: replace embedded game with WebGL remake"
```

---

### Task 9: Validate Gameplay, Responsive Behavior, and Failure Recovery

**Files:**
- Modify only when validation reveals a concrete defect in files from Tasks 1–8.
- Test: all existing and new test files.

**Interfaces:**
- Consumes: the complete local website and generated game bundle.
- Produces: verified implementation matching the acceptance criteria.

- [ ] **Step 1: Run the automated release checks**

Run:

```bash
npm ci
npm run build
npm test
git diff --check
```

Expected: all commands exit 0.

- [ ] **Step 2: Start the existing static site locally**

Run:

```bash
python3 -m http.server 4173
```

Expected: the homepage is available at `http://localhost:4173/`.

- [ ] **Step 3: Verify mobile landscape at 740×360**

Using the browser verification surface:

1. Set the viewport to 740×360.
2. Open `http://localhost:4173/`.
3. Confirm the local loading layer disappears and the bar scene renders.
4. Drag the scene left and right and confirm aim changes without scrolling the page.
5. Hold and release the charge button.
6. Confirm the power meter changes, a ball launches, and a resolved throw returns a ready ball.
7. Repeat until one cup is sunk; confirm the cup disappears and remaining-cup count decreases.
8. Confirm Pause, Sound, and Fullscreen controls are reachable and work.
9. Confirm no horizontal overflow and no uncaught console errors.

- [ ] **Step 4: Verify mobile landscape at 844×390**

Repeat the Task 9 Step 3 interaction at 844×390. Confirm safe-area spacing keeps the charge button, power meter, and top controls inside the visible viewport.

- [ ] **Step 5: Verify portrait handling**

Set a portrait phone viewport. Confirm:

- the rotate-device overlay appears;
- physics and charging stop;
- returning to landscape restores the same cup count and throw count; and
- the overlay is not the only accessible status signal.

- [ ] **Step 6: Verify desktop controls and responsive layout**

At 1024×768 and 1440×900:

1. Drag with the mouse to aim.
2. Hold and release Space to throw.
3. Press Escape or the pause button to pause and resume.
4. Enter and exit fullscreen.
5. Confirm the guide, game cards, navigation, footer, analytics scripts, and legal links remain present.
6. Confirm no horizontal overflow or uncaught console errors.

- [ ] **Step 7: Exercise failure recovery**

In browser developer settings, block `assets/dist/beer-pong-game.js` and reload. Confirm the shell shows a readable failure state, retry control, and itch.io fallback while the rest of the page remains usable. Restore the bundle, activate Retry, and confirm the game starts.

- [ ] **Step 8: Exercise reduced motion and quality fallback**

Enable reduced-motion emulation and reload. Confirm camera embellishment and sink slow motion are absent while text and highlight feedback remain.

Temporarily force `selectInitialQuality()` to `QUALITY.LOW`, rebuild, and confirm gameplay rules and sink behavior remain unchanged. Revert that temporary change before continuing.

- [ ] **Step 9: Fix only observed defects and add regressions**

For each concrete defect:

1. Add or tighten the smallest relevant automated test.
2. Run it and verify failure.
3. Patch the responsible module only.
4. Run the focused test and then `npm test`.
5. Rebuild and repeat the affected browser check.

Do not add AI, new modes, imported art, music, persistent state, or unrelated site redesign during this pass.

- [ ] **Step 10: Final release verification**

Run:

```bash
npm run build
npm test
git status --short
```

Expected: build and tests PASS. `git status --short` lists only intentional validation fixes, or is clean if no defects were found.

- [ ] **Step 11: Commit validation fixes, if any**

If Step 9 produced fixes:

Review `git diff --name-only`, stage each intentional regression-test and
implementation file by its exact path, then run:

```bash
git commit -m "fix: harden Beer Pong browser gameplay"
```

If no files changed, do not create an empty commit.

---

### Task 10: Publish the Validated Site

**Files:**
- Create or modify: `.openai/hosting.json` only as required by the Sites hosting workflow.
- No source changes unless the production build exposes a deployment-specific defect.

**Interfaces:**
- Consumes: the exact validated Git commit from Task 9.
- Produces: a saved Sites version and production deployment URL.

- [ ] **Step 1: Read hosting state**

Check `.openai/hosting.json`. If it contains `project_id`, reuse it unchanged. If the file or `project_id` is absent, create exactly one Sites project and immediately persist its returned opaque ID.

- [ ] **Step 2: Push the exact source state**

Push the commit containing the validated bundle and source. The commit SHA used for the saved Sites version must identify that exact pushed state.

- [ ] **Step 3: Save and deploy one production version**

Use the Sites hosting workflow to:

1. prepare the source artifact from the pushed commit;
2. save a version;
3. deploy that saved version; and
4. inspect deployment status until it is terminal.

Expected: deployment status is successful and returns a production URL.

- [ ] **Step 4: Verify the production entry point**

Open the production URL once and confirm the homepage loads the local Beer Pong bundle rather than a Miniplay or itch.io iframe. Do not rerun the full interaction suite unless production behavior differs from the validated local build.

- [ ] **Step 5: Commit hosting metadata if it changed**

If `.openai/hosting.json` changed:

```bash
git add .openai/hosting.json
git commit -m "chore: configure Beer Pong site hosting"
```

Do not commit credentials or short-lived repository tokens.
