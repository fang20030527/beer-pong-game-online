# Beer Pong Light Cup Assist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make near-cup descending throws easier to sink with a subtle, physically continuous steering assist and a shorter legal-entry confirmation window.

**Architecture:** Add a pure `cup-assist.js` module that predicts the ball's intersection with cup-rim height and returns a bounded horizontal velocity correction toward the nearest eligible active cup. `physics-world.js` supplies the current ball sample and active cup positions before each fixed Rapier step; `sink-detector.js` remains the sole scoring authority and continues to require a downward rim crossing.

**Tech Stack:** JavaScript ES modules, Rapier 3D compat 0.19.3, Node.js test runner, esbuild, OpenAI Sites.

## Global Constraints

- Preserve aim sensitivity `0.0015`, charge cycle `2000ms`, throw speeds, gravity `-9.81`, and ball radius `0.028`.
- Enable light cup assist only while the ball is descending and `0–0.22` above a cup rim.
- Use predicted-rim capture radius `0.095`, maximum correction acceleration `3.0`, and maximum correction speed `0.55`.
- Correct horizontal `x/z` velocity only; never change vertical velocity.
- Target only the active cup nearest the predicted rim intersection.
- Keep all real cup, rim, table, and ball collisions active.
- Set sink detection radius to `0.054` and sink dwell time to `50ms`.
- Continue requiring a downward cup-rim crossing before a score.
- Preserve mobile-first touch controls and desktop mouse controls.
- Reuse Sites project ID `appgprj_6a64221ec290819190990ad6ea5ec7a3`; do not create a second site.

---

## File Structure

- `assets/js/game/config.js`: owns all light-assist and relaxed sink parameters.
- `assets/js/game/cup-assist.js`: pure prediction, target selection, and bounded horizontal velocity correction.
- `assets/js/game/physics-world.js`: applies the pure assist before each fixed physics step using only active cup positions.
- `tests/config.test.mjs`: locks the simple-mode parameter contract.
- `tests/cup-assist.test.mjs`: unit-tests eligibility, prediction, nearest-target selection, numerical safety, and correction limits.
- `tests/sink-detector.test.mjs`: verifies the `50ms` dwell window without weakening legal downward entry.
- `tests/physics-world.test.mjs`: verifies the active physical rack gains a wider reachable sink envelope.
- `assets/dist/beer-pong-game.js`: rebuilt browser bundle.
- `assets/dist/beer-pong-game.js.map`: rebuilt source map.
- `dist/`: rebuilt deployable static site.

---

### Task 1: Define the Simple-Mode Contract

**Files:**
- Modify: `assets/js/game/config.js:1-49`
- Modify: `tests/config.test.mjs:1-39`
- Modify: `tests/sink-detector.test.mjs:1-59`

**Interfaces:**
- Consumes: existing frozen `GAME_CONFIG` and `createSinkTracker(cups, options?)`.
- Produces: `GAME_CONFIG.assist` with exact light-assist values; `GAME_CONFIG.sink.innerRadius === 0.054`; `GAME_CONFIG.sink.dwellMs === 50`.

- [ ] **Step 1: Write failing configuration tests**

Replace the first test in `tests/config.test.mjs` and append the assist contract:

```js
test("simple difficulty keeps the shared ball and cup scale", () => {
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

test("simple difficulty enables bounded cup assistance", () => {
  assert.deepEqual(GAME_CONFIG.assist, {
    enabled: true,
    captureRadius: 0.095,
    maxHeight: 0.22,
    maxAcceleration: 3.0,
    maxCorrectionSpeed: 0.55,
  });
});
```

Keep the existing control test unchanged because simple mode does not alter aim or charge timing.

- [ ] **Step 2: Write the failing `50ms` dwell assertion**

Replace the first sink-detector test with:

```js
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
```

The crossing candidate begins at `30ms`, so `75ms` remains below the `50ms` threshold and `81ms` exceeds it.

- [ ] **Step 3: Run focused tests and verify failure**

Run:

```bash
node --test tests/config.test.mjs tests/sink-detector.test.mjs
```

Expected: FAIL because `GAME_CONFIG.assist` is absent and the sink values are still `0.050` and `100`.

- [ ] **Step 4: Add the exact simple-mode configuration**

Insert between `physics` and `sink` in `assets/js/game/config.js`, then update `sink`:

```js
  assist: Object.freeze({
    enabled: true,
    captureRadius: 0.095,
    maxHeight: 0.22,
    maxAcceleration: 3.0,
    maxCorrectionSpeed: 0.55,
  }),
  sink: Object.freeze({
    innerRadius: 0.054,
    dwellMs: 50,
  }),
```

- [ ] **Step 5: Run focused tests and commit**

Run:

```bash
node --test tests/config.test.mjs tests/sink-detector.test.mjs
```

Expected: all focused tests PASS.

```bash
git add assets/js/game/config.js tests/config.test.mjs tests/sink-detector.test.mjs
git commit -m "feat: define simple Beer Pong difficulty"
```

---

### Task 2: Build the Pure Cup-Assist Module

**Files:**
- Create: `assets/js/game/cup-assist.js`
- Create: `tests/cup-assist.test.mjs`

**Interfaces:**
- Consumes: `ball` shaped as `{ x, y, z, velocity: { x, y, z } }`, cup rim positions shaped as `{ id, x, y, z }[]`, and optional settings.
- Produces: `applyCupAssist(ball, cups, options?) -> { x, y, z }`, a fresh velocity object whose `y` always equals `ball.velocity.y`.

- [ ] **Step 1: Write failing eligibility and direction tests**

Create `tests/cup-assist.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../assets/js/game/config.js";
import { applyCupAssist } from "../assets/js/game/cup-assist.js";

const cup = Object.freeze({ id: "cup-0", x: 0, y: 0.9, z: -0.8 });
const options = Object.freeze({
  ...GAME_CONFIG.assist,
  gravity: GAME_CONFIG.physics.gravity,
  timestep: GAME_CONFIG.physics.timestep,
});

function createBall(overrides = {}) {
  return {
    x: 0.05,
    y: 1.02,
    z: -0.64,
    velocity: { x: 0, y: -1.2, z: -1.7 },
    ...overrides,
  };
}

test("descending near-cup trajectories receive horizontal correction", () => {
  const ball = createBall();
  const corrected = applyCupAssist(ball, [cup], options);

  assert.ok(corrected.x < ball.velocity.x);
  assert.notEqual(corrected.z, ball.velocity.z);
  assert.equal(corrected.y, ball.velocity.y);
});

test("ineligible trajectories keep their original velocity", () => {
  const cases = [
    createBall({ velocity: { x: 0, y: 0.2, z: -1.7 } }),
    createBall({ y: 0.89 }),
    createBall({ y: 1.13 }),
    createBall({ x: 0.5 }),
  ];

  for (const ball of cases) {
    assert.deepEqual(applyCupAssist(ball, [cup], options), ball.velocity);
  }
});
```

- [ ] **Step 2: Write failing target, bounds, and safety tests**

Append:

```js
test("the nearest predicted active cup is the only target", () => {
  const ball = createBall({ x: 0.04 });
  const left = { id: "left", x: -0.06, y: 0.9, z: -0.8 };
  const right = { id: "right", x: 0.06, y: 0.9, z: -0.8 };

  const both = applyCupAssist(ball, [left, right], options);
  const rightOnly = applyCupAssist(ball, [right], options);
  const removedRight = applyCupAssist(ball, [left], options);

  assert.deepEqual(both, rightOnly);
  assert.notDeepEqual(removedRight, rightOnly);
});

test("correction obeys acceleration and speed limits", () => {
  const ball = createBall();
  const corrected = applyCupAssist(ball, [cup], options);
  const delta = Math.hypot(
    corrected.x - ball.velocity.x,
    corrected.z - ball.velocity.z,
  );

  assert.ok(
    delta <= options.maxAcceleration * options.timestep + 1e-12,
  );
  assert.equal(corrected.y, ball.velocity.y);
});

test("disabled or invalid input is a numerical no-op", () => {
  const ball = createBall();

  assert.deepEqual(
    applyCupAssist(ball, [cup], { ...options, enabled: false }),
    ball.velocity,
  );
  assert.deepEqual(
    applyCupAssist(
      { ...ball, x: Number.NaN },
      [cup],
      options,
    ),
    ball.velocity,
  );
  assert.deepEqual(applyCupAssist(ball, [], options), ball.velocity);
});
```

- [ ] **Step 3: Run the test and verify import failure**

Run:

```bash
node --test tests/cup-assist.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `cup-assist.js`.

- [ ] **Step 4: Implement prediction and bounded correction**

Create `assets/js/game/cup-assist.js`:

```js
import { GAME_CONFIG } from "./config.js";

function finite(...values) {
  return values.every(Number.isFinite);
}

function timeToRim(ball, rimY, gravity) {
  const height = ball.y - rimY;
  const discriminant =
    ball.velocity.y ** 2 - 2 * gravity * height;
  if (discriminant < 0) return null;

  const time =
    (-ball.velocity.y - Math.sqrt(discriminant)) / gravity;
  return Number.isFinite(time) && time > 0 ? time : null;
}

function limitVector(x, z, limit) {
  const magnitude = Math.hypot(x, z);
  if (magnitude <= limit || magnitude === 0) return { x, z };
  const scale = limit / magnitude;
  return { x: x * scale, z: z * scale };
}

export function applyCupAssist(
  ball,
  cups,
  {
    enabled = GAME_CONFIG.assist.enabled,
    captureRadius = GAME_CONFIG.assist.captureRadius,
    maxHeight = GAME_CONFIG.assist.maxHeight,
    maxAcceleration = GAME_CONFIG.assist.maxAcceleration,
    maxCorrectionSpeed = GAME_CONFIG.assist.maxCorrectionSpeed,
    gravity = GAME_CONFIG.physics.gravity,
    timestep = GAME_CONFIG.physics.timestep,
  } = {},
) {
  const original = {
    x: ball?.velocity?.x,
    y: ball?.velocity?.y,
    z: ball?.velocity?.z,
  };
  if (
    !enabled
    || !Array.isArray(cups)
    || cups.length === 0
    || !finite(
      ball?.x,
      ball?.y,
      ball?.z,
      original.x,
      original.y,
      original.z,
      captureRadius,
      maxHeight,
      maxAcceleration,
      maxCorrectionSpeed,
      gravity,
      timestep,
    )
    || original.y >= 0
    || gravity >= 0
    || captureRadius <= 0
    || maxHeight <= 0
    || maxAcceleration <= 0
    || maxCorrectionSpeed <= 0
    || timestep <= 0
  ) {
    return original;
  }

  let target = null;
  for (const cup of cups) {
    if (!finite(cup?.x, cup?.y, cup?.z)) continue;
    const height = ball.y - cup.y;
    if (height < 0 || height > maxHeight) continue;

    const time = timeToRim(ball, cup.y, gravity);
    if (time === null) continue;
    const predictedX = ball.x + original.x * time;
    const predictedZ = ball.z + original.z * time;
    const distance = Math.hypot(
      cup.x - predictedX,
      cup.z - predictedZ,
    );
    if (
      distance > captureRadius
      || (target && distance >= target.distance)
    ) {
      continue;
    }
    target = { cup, distance, predictedX, predictedZ, time };
  }

  if (!target) return original;

  const weight = 1 - target.distance / captureRadius;
  const wanted = limitVector(
    ((target.cup.x - target.predictedX) / target.time) * weight,
    ((target.cup.z - target.predictedZ) / target.time) * weight,
    maxCorrectionSpeed,
  );
  const change = limitVector(
    wanted.x,
    wanted.z,
    maxAcceleration * timestep,
  );

  return {
    x: original.x + change.x,
    y: original.y,
    z: original.z + change.z,
  };
}
```

- [ ] **Step 5: Run focused tests and commit**

Run:

```bash
node --test tests/cup-assist.test.mjs
```

Expected: all cup-assist tests PASS.

```bash
git add assets/js/game/cup-assist.js tests/cup-assist.test.mjs
git commit -m "feat: add light cup steering"
```

---

### Task 3: Apply Assistance to Active Physical Cups

**Files:**
- Modify: `assets/js/game/physics-world.js:1-229`
- Modify: `tests/physics-world.test.mjs:1-105`

**Interfaces:**
- Consumes: `applyCupAssist(ball, rimPositions, options?)`, `createRackPositions()`, and the existing fixed-step physics loop.
- Produces: `createPhysicsWorld({ assistEnabled? }?)`; assist defaults to `GAME_CONFIG.assist.enabled` and receives only cups still present in the physical world. `setBallVelocity(velocity)` mirrors the existing deterministic `setBallTranslation(position)` test control.

- [ ] **Step 1: Add a failing physical integration test**

Append:

```js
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
```

- [ ] **Step 2: Run the physical test and verify failure**

Run:

```bash
node --test tests/physics-world.test.mjs
```

Expected: FAIL because `createPhysicsWorld` does not yet expose `setBallVelocity` or apply the assist.

- [ ] **Step 3: Store active cup bodies together with their positions**

At the top of `physics-world.js`, import:

```js
import { applyCupAssist } from "./cup-assist.js";
```

Change the factory signature and cup map:

```js
export async function createPhysicsWorld({
  assistEnabled = GAME_CONFIG.assist.enabled,
} = {}) {
```

```js
  const cups = new Map(
    createRackPositions().map((position) => [
      position.id,
      {
        body: createCup(world, position),
        position,
      },
    ]),
  );
```

- [ ] **Step 4: Apply assistance before each Rapier fixed step**

Add inside the fixed-step `while` loop immediately before `world.step(eventQueue)`:

```js
      if (assistEnabled && ballBody.isEnabled()) {
        const ball = copyBallSample(ballBody);
        const rimPositions = [...cups.values()].map(
          ({ position }) => ({
            ...position,
            y: position.y + GAME_CONFIG.cup.height,
          }),
        );
        const velocity = applyCupAssist(ball, rimPositions);
        ballBody.setLinvel(velocity, true);
      }
```

- [ ] **Step 5: Keep removal and reset consistent with the new map shape**

Replace `removeCup` and the cup creation inside `resetRack`:

```js
    removeCup(cupId) {
      const cup = cups.get(cupId);
      if (!cup) throw new Error(`Unknown cup: ${cupId}`);
      world.removeRigidBody(cup.body);
      cups.delete(cupId);
    },
    resetRack() {
      for (const position of createRackPositions()) {
        if (cups.has(position.id)) continue;
        cups.set(position.id, {
          body: createCup(world, position),
          position,
        });
      }
      resetBall();
    },
```

Because `rimPositions` is rebuilt from `cups.values()` every fixed step, a removed cup immediately stops being an assist target and a reset cup immediately becomes eligible.

- [ ] **Step 6: Add the deterministic velocity control and run physics tests**

Add beside `setBallTranslation` in the returned physics API:

```js
    setBallVelocity(velocity) {
      ballBody.setLinvel(velocity, true);
    },
```

Run:

```bash
node --test tests/physics-world.test.mjs
```

Expected: all physics tests PASS. The assisted sample gains negative `x` and `z` correction toward `cup-0`, the unassisted sample does not, and removing `cup-0` makes the sample match the unassisted control.

- [ ] **Step 7: Run all tests and commit**

Run:

```bash
npm test
```

Expected: the full Node.js test suite PASS with zero failures.

```bash
git add assets/js/game/physics-world.js tests/physics-world.test.mjs
git commit -m "feat: assist near-cup physical throws"
```

---

### Task 4: Build, Verify, and Publish

**Files:**
- Modify: `assets/dist/beer-pong-game.js`
- Modify: `assets/dist/beer-pong-game.js.map`
- Modify: `dist/assets/dist/beer-pong-game.js`
- Modify: `dist/assets/dist/beer-pong-game.js.map`
- Inspect: `.openai/hosting.json`

**Interfaces:**
- Consumes: the completed source and test suite.
- Produces: a rebuilt deployable site and a new saved Sites version deployed to the existing production URL.

- [ ] **Step 1: Build the game and site**

Run:

```bash
npm run build
```

Expected: esbuild completes without errors and `dist/` contains the refreshed static site.

- [ ] **Step 2: Re-run the complete automated checks**

Run:

```bash
npm test
git diff --check
```

Expected: all tests PASS and `git diff --check` prints no errors.

- [ ] **Step 3: Verify the production bundle in a local browser**

Serve `dist/` over localhost, then test a mobile viewport first and a desktop viewport second.

Mobile acceptance:

- Touch drag still aims smoothly.
- A medium-power throw that approaches a cup opening bends subtly, never snaps.
- Clear misses remain misses.
- Sink, cup removal, score, vibration setting, pause, reset, and rotate overlay remain functional.

Desktop acceptance:

- Mouse drag and hold/release remain functional.
- The same assistance behavior is present without device-specific tuning.
- No console error or WebGL context error appears.

- [ ] **Step 4: Commit rebuilt artifacts**

```bash
git add assets/dist/beer-pong-game.js assets/dist/beer-pong-game.js.map dist
git commit -m "build: bundle simple Beer Pong difficulty"
```

- [ ] **Step 5: Update the existing Sites deployment**

Read `.openai/hosting.json`, confirm its project ID is exactly `appgprj_6a64221ec290819190990ad6ea5ec7a3`, push the exact committed source state, save a version whose `commit_sha` identifies that pushed state, and deploy only that saved version. Do not call `create_site`.

Expected: the deployment reaches a terminal success state and the production URL remains:

```text
https://beer-pong-arcade.trueman-fang.chatgpt.site
```

---

## Completion Criteria

- Every automated test passes.
- Near-cup descending throws receive bounded, visually subtle correction.
- Upward, below-rim, invalid, disabled, and clear-miss trajectories remain unchanged.
- Removed cups never attract the ball.
- Scores still require downward rim crossing and `50ms` of valid dwell.
- Mobile touch and desktop mouse play remain intact.
- Rebuilt artifacts are committed.
- The saved Sites version is successfully deployed to the existing production site.
