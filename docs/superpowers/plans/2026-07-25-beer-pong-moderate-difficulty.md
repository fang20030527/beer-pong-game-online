# Beer Pong Moderate Difficulty Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make cup sinking forgiving enough for an intermediate difficulty while preserving honest physics and the current aim-and-charge interaction.

**Architecture:** Move every difficulty-sensitive dimension and timing value into `GAME_CONFIG`, then make rendering, physics, sink detection, input, and charge timing consume those values. Validate both individual rules and a small physical throw envelope so the game has multiple nearby successful inputs instead of one exact solution.

**Tech Stack:** JavaScript ES modules, Three.js 0.185.1, Rapier 3D compat 0.19.3, Node.js test runner, esbuild.

## Global Constraints

- Do not add magnetic attraction, aim snapping, automatic correction, or guaranteed sinks.
- Set physical and rendered ball radius to `0.028`.
- Set cup outer rim radius to `0.060` and sink detection radius to `0.050`.
- Set rack spacing to `0.125` horizontally and `0.110` longitudinally.
- Set cup rim restitution to `0.28`, cup bottom restitution to `0.12`, and sink dwell time to `100ms`.
- Set aim sensitivity to `0.0015` and the complete charge cycle to `2000ms`.
- Preserve the current nonlinear throw-speed curve and all pause, reset, statistics, orientation, sound, and vibration behavior.

---

## File Structure

- `assets/js/game/config.js`: single source of truth for difficulty parameters.
- `assets/js/game/rack-layout.js`: derives cup positions from rack configuration.
- `assets/js/game/scene-renderer.js`: draws ball, cups, and aim guide from shared configuration.
- `assets/js/game/physics-world.js`: creates physical ball and cup colliders from shared configuration.
- `assets/js/game/sink-detector.js`: evaluates legal downward cup entry using shared sink settings.
- `assets/js/game/input-controller.js`: converts pointer distance into aim deltas using shared sensitivity.
- `assets/js/game/game-state.js`: owns pure charge-to-speed and elapsed-time-to-charge mappings.
- `assets/js/game/main.js`: coordinates the pure charge timing helper with the animation loop.
- `tests/config.test.mjs`: locks the intermediate-difficulty parameter contract.
- `tests/rack-layout.test.mjs`: verifies the enlarged rack remains centered and non-overlapping.
- `tests/input-controller.test.mjs`: verifies the reduced aim sensitivity.
- `tests/game-state.test.mjs`: verifies the slower triangular charge cycle.
- `tests/sink-detector.test.mjs`: verifies the shorter legal-entry window and rejection cases.
- `tests/physics-world.test.mjs`: verifies a neighborhood of reachable physical sinks.

---

### Task 1: Centralize Intermediate-Difficulty Dimensions

**Files:**
- Create: `tests/config.test.mjs`
- Modify: `assets/js/game/config.js:1-27`
- Modify: `assets/js/game/rack-layout.js:1-29`
- Modify: `tests/rack-layout.test.mjs:1-21`

**Interfaces:**
- Consumes: existing `GAME_CONFIG` object and `createRackPositions(options?)`.
- Produces: `GAME_CONFIG.cup`, `GAME_CONFIG.rack`, `GAME_CONFIG.aim.sensitivity`, and `GAME_CONFIG.throw.chargeCycleMs`; default rack positions derived from `GAME_CONFIG.rack`.

- [ ] **Step 1: Write the failing configuration tests**

```js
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/config.test.mjs tests/rack-layout.test.mjs`

Expected: FAIL because `cup`, `rack`, `aim.sensitivity`, and `throw.chargeCycleMs` are not defined.

- [ ] **Step 3: Add the shared configuration**

```js
export const GAME_CONFIG = Object.freeze({
  cupCount: 10,
  aim: Object.freeze({
    minYaw: -0.34,
    maxYaw: 0.34,
    minPitch: 0.24,
    maxPitch: 0.78,
    initialPitch: 0.48,
    sensitivity: 0.0015,
  }),
  throw: Object.freeze({
    minSpeed: 2.6,
    maxSpeed: 8.8,
    chargeExponent: 1.6,
    chargeCycleMs: 2_000,
    maxDurationMs: 8_000,
  }),
  rack: Object.freeze({
    centerZ: -0.82,
    spacingX: 0.125,
    spacingZ: 0.110,
    y: 0.79,
  }),
  cup: Object.freeze({
    outerRadius: 0.060,
    bottomRadius: 0.046,
    height: 0.11,
    rimTubeRadius: 0.004,
    wallRadius: 0.058,
    wallHalfWidth: 0.008,
    wallHalfHeight: 0.055,
    wallHalfDepth: 0.016,
    rimRestitution: 0.28,
    bottomRestitution: 0.12,
  }),
  physics: Object.freeze({
    timestep: 1 / 60,
    gravity: -9.81,
    ballRadius: 0.028,
    ballMass: 0.0027,
  }),
  sink: Object.freeze({
    innerRadius: 0.050,
    dwellMs: 100,
  }),
});
```

Change the rack defaults to:

```js
export function createRackPositions({
  centerZ = GAME_CONFIG.rack.centerZ,
  spacingX = GAME_CONFIG.rack.spacingX,
  spacingZ = GAME_CONFIG.rack.spacingZ,
  y = GAME_CONFIG.rack.y,
} = {}) {
```

- [ ] **Step 4: Add rack-spacing assertions**

```js
const rack = createRackPositions();
const lastRow = rack.filter((cup) => cup.row === 4);

assert.equal(lastRow[1].x - lastRow[0].x, 0.125);
assert.ok(
  lastRow.at(-1).x + GAME_CONFIG.cup.outerRadius < 0.62,
  "the enlarged rack must remain on the table",
);
```

- [ ] **Step 5: Run tests and commit**

Run: `node --test tests/config.test.mjs tests/rack-layout.test.mjs`

Expected: PASS.

```bash
git add assets/js/game/config.js assets/js/game/rack-layout.js tests/config.test.mjs tests/rack-layout.test.mjs
git commit -m "feat: define moderate Beer Pong difficulty"
```

---

### Task 2: Align Rendered and Physical Ball/Cup Geometry

**Files:**
- Modify: `assets/js/game/scene-renderer.js:1-305`
- Modify: `assets/js/game/physics-world.js:27-85`
- Modify: `assets/js/game/main.js:20-30`
- Test: `tests/config.test.mjs`
- Test: `tests/physics-world.test.mjs`

**Interfaces:**
- Consumes: `GAME_CONFIG.physics.ballRadius`, `GAME_CONFIG.cup`, and `GAME_CONFIG.sink`.
- Produces: matching visual and physical ball/cup sizes; cup volumes constructed from the same cup height and sink radius.

- [ ] **Step 1: Extend the failing configuration contract**

```js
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
```

- [ ] **Step 2: Run the focused test**

Run: `node --test tests/config.test.mjs`

Expected: FAIL if the physical inner wall and scoring radius diverge.

- [ ] **Step 3: Make scene geometry consume `GAME_CONFIG`**

At the top of `scene-renderer.js`:

```js
import { GAME_CONFIG } from "./config.js";
import { chargeToSpeed } from "./game-state.js";
```

Use the shared ball radius:

```js
const radius = GAME_CONFIG.physics.ballRadius;
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(radius, 24, 16),
  material,
);
const seam = new THREE.Mesh(
  new THREE.TorusGeometry(radius + 0.0002, 0.0007, 5, 28),
  seamMaterial,
);
```

Use shared cup dimensions:

```js
const { outerRadius, bottomRadius, height, rimTubeRadius } = GAME_CONFIG.cup;
const body = new THREE.Mesh(
  new THREE.CylinderGeometry(
    outerRadius,
    bottomRadius,
    height,
    20,
    1,
    true,
  ),
  cupMaterial,
);
const rim = new THREE.Mesh(
  new THREE.TorusGeometry(outerRadius, rimTubeRadius, 8, 24),
  cupMaterial,
);
rim.position.y = height / 2;
```

- [ ] **Step 4: Make physics colliders consume `GAME_CONFIG.cup`**

```js
const {
  wallRadius,
  wallHalfWidth,
  wallHalfHeight,
  wallHalfDepth,
  rimRestitution,
  bottomRadius,
  bottomRestitution,
} = GAME_CONFIG.cup;

const wall = RAPIER.ColliderDesc.cuboid(
  wallHalfWidth,
  wallHalfHeight,
  wallHalfDepth,
)
  .setTranslation(
    Math.cos(angle) * wallRadius,
    wallHalfHeight,
    Math.sin(angle) * wallRadius,
  )
  .setFriction(0.35)
  .setRestitution(rimRestitution);

const bottom = RAPIER.ColliderDesc.cylinder(0.006, bottomRadius)
  .setTranslation(0, 0.006, 0)
  .setFriction(0.45)
  .setRestitution(bottomRestitution);
```

Construct scoring volumes in `main.js` from the shared values:

```js
function createCupVolumes() {
  return createRackPositions().map((cup) => ({
    ...cup,
    y: cup.y + GAME_CONFIG.cup.height,
    innerRadius: GAME_CONFIG.sink.innerRadius,
  }));
}
```

- [ ] **Step 5: Run geometry and physics tests and commit**

Run: `node --test tests/config.test.mjs tests/rack-layout.test.mjs tests/physics-world.test.mjs`

Expected: PASS.

```bash
git add assets/js/game/scene-renderer.js assets/js/game/physics-world.js assets/js/game/main.js tests/config.test.mjs tests/physics-world.test.mjs
git commit -m "feat: align Beer Pong ball and cup geometry"
```

---

### Task 3: Widen Aim and Charge Timing Windows

**Files:**
- Modify: `assets/js/game/input-controller.js:1-40`
- Modify: `assets/js/game/game-state.js:20-35`
- Modify: `assets/js/game/main.js:228-234`
- Modify: `assets/js/game/scene-renderer.js:265-305`
- Modify: `tests/input-controller.test.mjs:10-25`
- Modify: `tests/game-state.test.mjs`

**Interfaces:**
- Consumes: `GAME_CONFIG.aim.sensitivity` and `GAME_CONFIG.throw.chargeCycleMs`.
- Produces: `elapsedToCharge(elapsedMs: number): number`, returning a triangular `0..1..0` charge value.

- [ ] **Step 1: Update the failing input expectation**

```js
assert.deepEqual(output.actions, [
  { type: "AIM_DELTA", yaw: 0.06, pitch: 0.03 },
]);
```

- [ ] **Step 2: Add charge-cycle tests**

```js
import { elapsedToCharge } from "../assets/js/game/game-state.js";

test("charge rises and falls over a two-second cycle", () => {
  assert.equal(elapsedToCharge(0), 0);
  assert.equal(elapsedToCharge(500), 0.5);
  assert.equal(elapsedToCharge(1_000), 1);
  assert.equal(elapsedToCharge(1_500), 0.5);
  assert.equal(elapsedToCharge(2_000), 0);
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `node --test tests/input-controller.test.mjs tests/game-state.test.mjs`

Expected: FAIL with the old aim deltas and missing `elapsedToCharge` export.

- [ ] **Step 4: Consume shared aim sensitivity**

```js
import { GAME_CONFIG } from "./config.js";

const round = (value) => Math.round(value * 1_000) / 1_000;

const yaw = round(
  (event.clientX - previousPoint.x) * GAME_CONFIG.aim.sensitivity,
);
const pitch = round(
  (previousPoint.y - event.clientY) * GAME_CONFIG.aim.sensitivity,
);
```

- [ ] **Step 5: Implement and consume pure charge timing**

In `game-state.js`:

```js
export function elapsedToCharge(elapsedMs) {
  const cycleMs = GAME_CONFIG.throw.chargeCycleMs;
  const cycle = ((Math.max(0, elapsedMs) % cycleMs) / cycleMs);
  return cycle <= 0.5 ? cycle * 2 : (1 - cycle) * 2;
}
```

In `main.js`:

```js
commit({
  type: "SET_CHARGE",
  charge: elapsedToCharge(now - chargeStartedAt),
});
```

Update the rendered aim guide so it matches the actual nonlinear throw:

```js
const speed = chargeToSpeed(charge);
const gravity = GAME_CONFIG.physics.gravity;
// ...
0.92 + velocity.y * time + 0.5 * gravity * time * time
```

- [ ] **Step 6: Run tests and commit**

Run: `node --test tests/input-controller.test.mjs tests/game-state.test.mjs`

Expected: PASS.

```bash
git add assets/js/game/input-controller.js assets/js/game/game-state.js assets/js/game/main.js assets/js/game/scene-renderer.js tests/input-controller.test.mjs tests/game-state.test.mjs
git commit -m "feat: widen Beer Pong control windows"
```

---

### Task 4: Validate Honest but Forgiving Sink Behavior

**Files:**
- Modify: `tests/sink-detector.test.mjs:5-58`
- Modify: `tests/physics-world.test.mjs:49-71`
- Modify: `assets/js/game/sink-detector.js` only if the tests expose a rule defect.

**Interfaces:**
- Consumes: `createSinkTracker(cups, options?)`, `createPhysicsWorld()`, `createRackPositions()`, and `GAME_CONFIG`.
- Produces: regression coverage for 100ms dwell, no upward/side-entry scores, and several nearby successful throws.

- [ ] **Step 1: Update sink-rule fixtures to shared defaults**

```js
import { GAME_CONFIG } from "../assets/js/game/config.js";

const cup = {
  id: "cup-0",
  x: 0,
  y: 0.9,
  z: -0.8,
  innerRadius: GAME_CONFIG.sink.innerRadius,
};

test("a downward crossing scores after the moderate dwell window", () => {
  const tracker = createSinkTracker([cup]);
  tracker.sample({ x: 0, y: 0.92, z: -0.8, velocityY: -1 }, 0);
  tracker.sample({ x: 0, y: 0.88, z: -0.8, velocityY: -0.8 }, 30);
  assert.equal(
    tracker.sample({ x: 0, y: 0.84, z: -0.8, velocityY: 0 }, 135),
    "cup-0",
  );
});
```

- [ ] **Step 2: Preserve failure-path coverage**

```js
tracker.sample({ x: 0.07, y: 0.92, z: -0.8, velocityY: -1 }, 0);
assert.equal(
  tracker.sample({ x: 0.07, y: 0.84, z: -0.8, velocityY: -1 }, 200),
  null,
);

tracker.reset();
tracker.sample({ x: 0, y: 0.88, z: -0.8, velocityY: 1 }, 0);
assert.equal(
  tracker.sample({ x: 0, y: 0.84, z: -0.8, velocityY: 0 }, 200),
  null,
);
```

- [ ] **Step 3: Add a physical throw-envelope helper and test**

```js
async function simulateThrow({ yaw, pitch, speed }) {
  const physics = await createPhysicsWorld();
  const cups = createRackPositions().map((cup) => ({
    ...cup,
    y: cup.y + GAME_CONFIG.cup.height,
    innerRadius: GAME_CONFIG.sink.innerRadius,
  }));
  const tracker = createSinkTracker(cups);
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

test("nearby central throws provide multiple physical sink solutions", async () => {
  const throws = [
    { yaw: -0.015, pitch: 0.42, speed: 4.7 },
    { yaw: 0, pitch: 0.42, speed: 4.7 },
    { yaw: 0.015, pitch: 0.42, speed: 4.7 },
    { yaw: -0.015, pitch: 0.42, speed: 4.9 },
    { yaw: 0, pitch: 0.42, speed: 4.9 },
    { yaw: 0.015, pitch: 0.42, speed: 4.9 },
    { yaw: -0.015, pitch: 0.42, speed: 5.1 },
    { yaw: 0, pitch: 0.42, speed: 5.1 },
    { yaw: 0.015, pitch: 0.42, speed: 5.1 },
  ];
  const results = [];
  for (const throwConfig of throws) {
    results.push(await simulateThrow(throwConfig));
  }
  assert.ok(
    results.filter(Boolean).length >= 3,
    "expected at least three nearby physical sink solutions",
  );
});
```

- [ ] **Step 4: Run behavior tests and tune only within approved bounds**

Run: `node --test tests/sink-detector.test.mjs tests/physics-world.test.mjs`

Expected: PASS with at least three of nine nearby physical throws sinking. If the envelope misses, adjust only the approved cup wall placement or restitution values while keeping ball radius `0.028`, sink radius `0.050`, dwell `100ms`, and no trajectory modification.

- [ ] **Step 5: Commit**

```bash
git add tests/sink-detector.test.mjs tests/physics-world.test.mjs assets/js/game/sink-detector.js
git commit -m "test: verify forgiving Beer Pong sink envelope"
```

---

### Task 5: Build, Regression-Test, and Publish

**Files:**
- Generated: `assets/dist/beer-pong-game.js`
- Generated: `assets/dist/beer-pong-game.js.map`
- Generated: `dist/**`

**Interfaces:**
- Consumes: all completed implementation tasks.
- Produces: validated production bundle and a new saved/deployed Sites version.

- [ ] **Step 1: Run the complete validation**

Run:

```bash
npm run build
npm test
git diff --check
```

Expected: the game bundle and worker-compatible static build succeed, all tests pass, and `git diff --check` prints no errors.

- [ ] **Step 2: Commit the generated game bundle**

```bash
git add assets/dist/beer-pong-game.js assets/dist/beer-pong-game.js.map
git commit -m "build: bundle moderate Beer Pong difficulty"
```

- [ ] **Step 3: Publish the exact validated source**

Create a fresh short-lived Sites source credential for project `appgprj_6a64221ec290819190990ad6ea5ec7a3`, push the current `main` HEAD with a per-command authorization header, package the current `dist` output with the Sites `package-site.sh` helper, save one version using that HEAD SHA, and deploy it with owner-only access.

- [ ] **Step 4: Poll and hand off**

Poll the returned deployment until `status` is `succeeded`. Open the exact returned URL in Codex and confirm the existing production address remains:

```text
https://beer-pong-arcade.trueman-fang.chatgpt.site
```
