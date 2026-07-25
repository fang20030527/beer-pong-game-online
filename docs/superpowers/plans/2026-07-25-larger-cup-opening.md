# Beer Pong Larger Cup Opening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enlarge the rendered, physical, and scoring cup opening by approximately 20% so nearby throws sink more often without changing the ball or controls.

**Architecture:** Keep `GAME_CONFIG` as the only source of cup, rack, scoring, and assist dimensions. Existing rendering, rack layout, Rapier collision, sink detection, and assist modules continue consuming that configuration, so the behavior changes without new runtime state.

**Tech Stack:** JavaScript ES modules, Three.js 0.185.1, Rapier 3D compat 0.19.3, Node.js test runner, esbuild, OpenAI Sites.

## Global Constraints

- Set cup outer radius to `0.072`, bottom radius to `0.055`, and rim tube radius to `0.005`.
- Set wall center radius to `0.070`, radial half-width to `0.010`, and tangential half-depth to `0.019`.
- Set sink detection radius to `0.065` and keep dwell time `50ms`.
- Set rack horizontal spacing to `0.150` and longitudinal spacing to `0.132`.
- Set assist capture radius to `0.114`.
- Preserve cup height `0.11`, wall half-height `0.055`, ball radius `0.028`, gravity `-9.81`, aim sensitivity `0.0015`, and charge cycle `2000ms`.
- Preserve light-assist acceleration `3.0`, correction speed `0.55`, and maximum height `0.22`.
- Preserve the removed-cup stall fix and strict downward crossing requirement.
- Reuse Sites project ID `appgprj_6a64221ec290819190990ad6ea5ec7a3`; do not create another site.

---

## File Structure

- `assets/js/game/config.js`: owns every new cup, rack, sink, and assist dimension.
- `tests/config.test.mjs`: locks the exact 20% enlargement contract and unchanged control/ball values.
- `tests/rack-layout.test.mjs`: verifies spacing, non-overlap, centering, and table bounds.
- `tests/physics-world.test.mjs`: verifies the enlarged physical rack has a wider fixed throw envelope and keeps known legal throws.
- `assets/dist/beer-pong-game.js`: rebuilt browser bundle.
- `assets/dist/beer-pong-game.js.map`: rebuilt source map.
- `dist/`: rebuilt deployable site.

---

### Task 1: Enlarge the Shared Cup Geometry

**Files:**
- Modify: `tests/physics-world.test.mjs:83-108`
- Modify: `assets/js/game/config.js:1-56`
- Modify: `tests/config.test.mjs:1-47`

**Interfaces:**
- Consumes: existing `GAME_CONFIG` fields.
- Produces: exact larger-cup geometry, sink radius, rack spacing, and assist capture radius consumed by all current game modules.

- [ ] **Step 1: Tighten the physical success-envelope test**

Change the final assertion in `nearby central throws provide multiple physical sink solutions`:

```js
  assert.ok(
    results.filter(Boolean).length >= 6,
    "expected at least six nearby physical sink solutions",
  );
```

- [ ] **Step 2: Run the physical test and verify the current size fails**

Run:

```bash
node --test tests/physics-world.test.mjs
```

Expected: FAIL because the current nine-throw sample produces five sinks, below the new minimum of six.

- [ ] **Step 3: Apply the exact shared dimensions**

Update the affected sections of `assets/js/game/config.js`:

```js
  rack: Object.freeze({
    centerZ: -0.82,
    spacingX: 0.150,
    spacingZ: 0.132,
    y: 0.79,
  }),
  cup: Object.freeze({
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
  }),
```

Update assist and sink:

```js
  assist: Object.freeze({
    enabled: true,
    captureRadius: 0.114,
    maxHeight: 0.22,
    maxAcceleration: 3.0,
    maxCorrectionSpeed: 0.55,
  }),
  sink: Object.freeze({
    innerRadius: 0.065,
    dwellMs: 50,
  }),
```

- [ ] **Step 4: Run the physical test**

Run:

```bash
node --test tests/physics-world.test.mjs
```

Expected: all physical tests PASS, including at least six sinks in the nine-throw sample and the known legal throw `{ yaw: 0, pitch: 0.44, speed: 4.8 }`.

- [ ] **Step 5: Lock the exact configuration**

Replace the first configuration test and update the assist assertion in `tests/config.test.mjs`:

```js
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
```

- [ ] **Step 6: Run configuration and physical tests, then commit**

Run:

```bash
node --test tests/config.test.mjs tests/physics-world.test.mjs
```

Expected: all focused tests PASS.

```bash
git add assets/js/game/config.js tests/config.test.mjs tests/physics-world.test.mjs
git commit -m "feat: enlarge Beer Pong cup openings"
```

---

### Task 2: Verify Rack Spacing and Table Bounds

**Files:**
- Modify: `tests/rack-layout.test.mjs:1-30`

**Interfaces:**
- Consumes: `createRackPositions()` and the new shared rack/cup dimensions.
- Produces: regression coverage proving cups remain centered, non-overlapping, and on the physical table.

- [ ] **Step 1: Replace the spacing and bounds assertions**

Replace the last-row assertions with:

```js
  const rows = [1, 2, 3, 4].map(
    (row) => rack.filter((cup) => cup.row === row),
  );
  const lastRow = rows.at(-1);

  assert.equal(lastRow[1].x - lastRow[0].x, 0.150);
  assert.equal(rows[1][0].z - rows[0][0].z, -0.132);
  assert.ok(
    GAME_CONFIG.rack.spacingX
      > GAME_CONFIG.cup.outerRadius * 2,
    "adjacent rendered rims must not overlap",
  );
  assert.ok(
    lastRow.at(-1).x + GAME_CONFIG.cup.outerRadius < 0.62,
    "the rack must remain inside the table width",
  );
  assert.ok(
    lastRow[0].z - GAME_CONFIG.cup.outerRadius > -1.35,
    "the rack must remain inside the far table edge",
  );
```

- [ ] **Step 2: Run rack tests**

Run:

```bash
node --test tests/rack-layout.test.mjs
```

Expected: all rack tests PASS with horizontal spacing `0.150`, longitudinal spacing `0.132`, and no overlap or table-bound violation.

- [ ] **Step 3: Commit rack coverage**

```bash
git add tests/rack-layout.test.mjs
git commit -m "test: lock larger cup rack spacing"
```

---

### Task 3: Measure the Enlarged Throw Envelope

**Files:**
- No source changes expected.

**Interfaces:**
- Consumes: the public `createPhysicsWorld`, `createSinkTracker`, and rack layout APIs.
- Produces: a deterministic acceptance count across 315 nearby throws.

- [ ] **Step 1: Run the fixed throw sweep**

Run:

```bash
node --input-type=module - <<'NODE'
import { createPhysicsWorld } from "./assets/js/game/physics-world.js";
import { createRackPositions } from "./assets/js/game/rack-layout.js";
import { GAME_CONFIG } from "./assets/js/game/config.js";
import { createSinkTracker } from "./assets/js/game/sink-detector.js";

const cups = createRackPositions().map((cup) => ({
  ...cup,
  y: cup.y + GAME_CONFIG.cup.height,
  innerRadius: GAME_CONFIG.sink.innerRadius,
}));

async function simulate(config) {
  const physics = await createPhysicsWorld();
  const tracker = createSinkTracker(cups);
  let sink = null;
  physics.launch(config);
  for (let frame = 0; frame < 480 && !sink; frame += 1) {
    const observation = physics.step(1 / 60);
    sink = tracker.sample(observation.ball, frame * (1_000 / 60));
    if (observation.outOfBounds) break;
  }
  physics.dispose();
  return sink;
}

const throws = [];
for (const yaw of [-0.06, -0.045, -0.03, -0.015, 0, 0.015, 0.03, 0.045, 0.06]) {
  for (const pitch of [0.42, 0.44, 0.46, 0.48, 0.5]) {
    for (const speed of [4.6, 4.7, 4.8, 4.9, 5, 5.1, 5.2]) {
      throws.push({ yaw, pitch, speed });
    }
  }
}

let sinks = 0;
for (const config of throws) {
  if (await simulate(config)) sinks += 1;
}

console.log(JSON.stringify({ total: throws.length, sinks }));
if (sinks <= 22) process.exitCode = 1;
NODE
```

Expected: `total` equals `315`, `sinks` is greater than the pre-enlargement light-assist baseline of `22`, and the script exits successfully.

- [ ] **Step 2: Run all automated tests and cleanliness checks**

Run:

```bash
npm test
git diff --check
if rg -n "\\[DEBUG-" assets tests; then exit 1; fi
```

Expected: every test passes, no whitespace errors appear, and no debug instrumentation remains.

---

### Task 4: Build and Publish

**Files:**
- Modify: `assets/dist/beer-pong-game.js`
- Modify: `assets/dist/beer-pong-game.js.map`
- Rebuild: `dist/`
- Inspect: `.openai/hosting.json`

**Interfaces:**
- Consumes: validated larger-cup source.
- Produces: a new saved Sites version deployed to the existing production URL.

- [ ] **Step 1: Build and retest**

Run:

```bash
npm run build
npm test
git diff --check
```

Expected: build succeeds and every automated test passes.

- [ ] **Step 2: Commit browser artifacts**

```bash
git add assets/dist/beer-pong-game.js assets/dist/beer-pong-game.js.map
git commit -m "build: bundle larger Beer Pong cups"
```

- [ ] **Step 3: Publish the exact committed state**

Read `.openai/hosting.json` and confirm project ID `appgprj_6a64221ec290819190990ad6ea5ec7a3`. Push the exact branch head with a short-lived Sites source credential, package `dist/` with the Sites packaging helper, save one version with the pushed commit SHA, and deploy that saved version with owner-only access. Do not call `create_site`.

- [ ] **Step 4: Poll deployment**

Poll the returned deployment ID to terminal success.

Expected production URL:

```text
https://beer-pong-arcade.trueman-fang.chatgpt.site
```

---

## Completion Criteria

- Rendered, physical, and scoring cup openings use the approved larger values.
- Cup rims do not overlap and the full rack remains on the table.
- The nine-throw physical sample produces at least six sinks.
- The 315-throw sweep produces more than 22 sinks.
- Known legal throws still sink.
- Removed-cup and animation-stall regressions remain fixed.
- Every automated test passes.
- Rebuilt artifacts are committed.
- The new saved version is deployed to the existing production site.
