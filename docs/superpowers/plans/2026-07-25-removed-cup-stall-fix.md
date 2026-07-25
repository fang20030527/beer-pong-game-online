# Beer Pong Removed Cup Stall Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent a removed cup from scoring again and guarantee that an invalid sink report cannot stop the animation loop with the ball frozen on screen.

**Architecture:** Give `sink-detector.js` explicit active-cup state so removal changes future sampling and rack reset restores the original IDs. Add a pure sink-report classifier between the detector and `main.js`; only valid active IDs enter the destructive sink path, while invalid IDs resolve as ordinary misses.

**Tech Stack:** JavaScript ES modules, Node.js test runner, Rapier 3D compat 0.19.3, esbuild, OpenAI Sites.

## Global Constraints

- Treat an already removed cup position as empty space.
- Preserve downward crossing, sink radius `0.054`, and dwell time `50ms`.
- Preserve the current `8000ms` maximum flight time.
- `sinkTracker.removeCup(cupId)` must be idempotent.
- `sinkTracker.reset()` must restore every cup supplied at tracker creation.
- Preserve `physics.removeCup(cupId)` throwing `Unknown cup` for an invalid ID.
- An invalid sink report must resolve immediately as an ordinary miss and reset the ball.
- Preserve mobile touch, desktop mouse, scoring, statistics, pause, sound, vibration, and rack-reset behavior.
- Reuse Sites project ID `appgprj_6a64221ec290819190990ad6ea5ec7a3`; do not create another site.

---

## File Structure

- `assets/js/game/sink-detector.js`: owns active cup IDs in addition to crossing candidates.
- `tests/sink-detector.test.mjs`: reproduces removed-cup rescoring and verifies rack reset.
- `assets/js/game/sink-report.js`: pure classification of detector output against current physical cup IDs.
- `tests/sink-report.test.mjs`: verifies `none`, `valid`, and `invalid` reports.
- `assets/js/game/main.js`: uses the classifier before destructive cup removal.
- `assets/dist/beer-pong-game.js`: rebuilt browser game bundle.
- `assets/dist/beer-pong-game.js.map`: rebuilt source map.
- `dist/`: rebuilt Sites deployment output.

---

### Task 1: Remove Cups from Future Sink Detection

**Files:**
- Modify: `assets/js/game/sink-detector.js:1-51`
- Modify: `tests/sink-detector.test.mjs:1-64`

**Interfaces:**
- Consumes: `createSinkTracker(cups, { dwellMs? })`.
- Produces: unchanged tracker methods `sample(ball, nowMs)`, `removeCup(cupId)`, and `reset()`, with `removeCup` now excluding the cup from future samples and `reset` restoring all initial cups.

- [ ] **Step 1: Write the failing removed-cup regression test**

Append to `tests/sink-detector.test.mjs`:

```js
function crossCup(tracker, startMs) {
  tracker.sample(
    { x: 0, y: 0.92, z: -0.8, velocityY: -1 },
    startMs,
  );
  return tracker.sample(
    { x: 0, y: 0.88, z: -0.8, velocityY: -1 },
    startMs + 1,
  );
}

test("a removed cup cannot score again", () => {
  const tracker = createSinkTracker([cup], { dwellMs: 0 });

  assert.equal(crossCup(tracker, 0), "cup-0");
  tracker.removeCup("cup-0");
  tracker.removeCup("cup-0");
  assert.equal(crossCup(tracker, 10), null);
});
```

The second crossing begins with a fresh above-rim sample, matching the start of a new throw. The repeated `removeCup()` also verifies idempotence.

- [ ] **Step 2: Run the focused test and verify the bug**

Run:

```bash
node --test tests/sink-detector.test.mjs
```

Expected: FAIL because the second crossing incorrectly returns `cup-0`.

- [ ] **Step 3: Add active-cup state**

The existing `reset()` is called only when the complete rack is restored, so it restores every initial cup ID together with the per-throw samples.

Update `assets/js/game/sink-detector.js`:

```js
export function createSinkTracker(
  cups,
  { dwellMs = GAME_CONFIG.sink.dwellMs } = {},
) {
  const initialCupIds = cups.map((cup) => cup.id);
  let activeCupIds = new Set(initialCupIds);
  let previousBall = null;
  let candidates = new Map();

  function sample(ball, nowMs) {
    for (const cup of cups) {
      if (!activeCupIds.has(cup.id)) continue;
      const inside = isInsideCup(ball, cup);
      const belowRim = ball.y < cup.y;
      const crossedDownward = previousBall
        && previousBall.y >= cup.y
        && belowRim
        && inside
        && ball.velocityY < 0;

      if (crossedDownward && !candidates.has(cup.id)) {
        candidates.set(cup.id, nowMs);
      }

      if (!candidates.has(cup.id)) continue;

      if (!inside || !belowRim) {
        candidates.delete(cup.id);
        continue;
      }

      if (nowMs - candidates.get(cup.id) >= dwellMs) {
        candidates.delete(cup.id);
        previousBall = ball;
        return cup.id;
      }
    }

    previousBall = ball;
    return null;
  }

  return {
    sample,
    removeCup(cupId) {
      activeCupIds.delete(cupId);
      candidates.delete(cupId);
    },
    reset() {
      activeCupIds = new Set(initialCupIds);
      previousBall = null;
      candidates = new Map();
    },
  };
}
```

- [ ] **Step 4: Add rack restoration coverage**

Append:

```js
test("rack reset restores removed cup eligibility", () => {
  const tracker = createSinkTracker([cup], { dwellMs: 0 });

  tracker.removeCup("cup-0");
  tracker.reset();
  assert.equal(crossCup(tracker, 0), "cup-0");
});
```

- [ ] **Step 5: Run focused tests and commit**

Run:

```bash
node --test tests/sink-detector.test.mjs
```

Expected: all sink-detector tests PASS.

```bash
git add assets/js/game/sink-detector.js tests/sink-detector.test.mjs
git commit -m "fix: exclude removed cups from sink detection"
```

---

### Task 2: Classify Sink Reports Before Destructive Removal

**Files:**
- Create: `assets/js/game/sink-report.js`
- Create: `tests/sink-report.test.mjs`
- Modify: `assets/js/game/main.js:1-252`

**Interfaces:**
- Consumes: `classifySinkReport(reportedCupId, activeCupIds)`.
- Produces: one of `{ status: "none", cupId: null }`, `{ status: "valid", cupId: string }`, or `{ status: "invalid", cupId: null }`.

- [ ] **Step 1: Write the failing classifier tests**

Create `tests/sink-report.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import {
  SINK_REPORT_STATUS,
  classifySinkReport,
} from "../assets/js/game/sink-report.js";

test("sink reports distinguish none, valid, and invalid cup ids", () => {
  const activeCupIds = ["cup-0", "cup-2"];

  assert.deepEqual(classifySinkReport(null, activeCupIds), {
    status: SINK_REPORT_STATUS.NONE,
    cupId: null,
  });
  assert.deepEqual(classifySinkReport("cup-2", activeCupIds), {
    status: SINK_REPORT_STATUS.VALID,
    cupId: "cup-2",
  });
  assert.deepEqual(classifySinkReport("cup-1", activeCupIds), {
    status: SINK_REPORT_STATUS.INVALID,
    cupId: null,
  });
  assert.deepEqual(classifySinkReport("cup-0", null), {
    status: SINK_REPORT_STATUS.INVALID,
    cupId: null,
  });
});
```

- [ ] **Step 2: Run the test and verify import failure**

Run:

```bash
node --test tests/sink-report.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `sink-report.js`.

- [ ] **Step 3: Implement the pure classifier**

Create `assets/js/game/sink-report.js`:

```js
export const SINK_REPORT_STATUS = Object.freeze({
  NONE: "none",
  VALID: "valid",
  INVALID: "invalid",
});

export function classifySinkReport(reportedCupId, activeCupIds) {
  if (!reportedCupId) {
    return {
      status: SINK_REPORT_STATUS.NONE,
      cupId: null,
    };
  }

  if (
    Array.isArray(activeCupIds)
    && activeCupIds.includes(reportedCupId)
  ) {
    return {
      status: SINK_REPORT_STATUS.VALID,
      cupId: reportedCupId,
    };
  }

  return {
    status: SINK_REPORT_STATUS.INVALID,
    cupId: null,
  };
}
```

- [ ] **Step 4: Run the classifier tests**

Run:

```bash
node --test tests/sink-report.test.mjs
```

Expected: all classifier tests PASS.

- [ ] **Step 5: Integrate classification into the animation loop**

Add to `main.js` imports:

```js
import {
  SINK_REPORT_STATUS,
  classifySinkReport,
} from "./sink-report.js";
```

Replace the beginning of `resolveThrow`:

```js
  function resolveThrow(observation, now) {
    const reportedCupId = sinkTracker.sample(observation.ball, now);
    const sinkReport = classifySinkReport(
      reportedCupId,
      physics.getActiveCupIds(),
    );
    const timedOut =
      now - flightStartedAt >= GAME_CONFIG.throw.maxDurationMs;
    const settled =
      now - flightStartedAt > 800
      && ballSpeed(observation.ball) < 0.08;

    if (
      sinkReport.status === SINK_REPORT_STATUS.NONE
      && !observation.outOfBounds
      && !timedOut
      && !settled
    ) {
      return;
    }

    commit({ type: "BEGIN_RESOLUTION" });
    if (sinkReport.status === SINK_REPORT_STATUS.VALID) {
      const sunkCupId = sinkReport.cupId;
      physics.removeCup(sunkCupId);
      sceneRenderer.removeCup(sunkCupId);
      sinkTracker.removeCup(sunkCupId);
      effects.playSink();
      commit({ type: "RESOLVE_SINK", cupId: sunkCupId });
    } else {
      commit({ type: "RESOLVE_MISS" });
    }
    physics.resetBall();
  }
```

This also replaces the duplicated `8_000` literal with the existing exact configuration value `GAME_CONFIG.throw.maxDurationMs`.

- [ ] **Step 6: Run the focused and full tests, then commit**

Run:

```bash
node --test tests/sink-report.test.mjs tests/sink-detector.test.mjs
npm test
```

Expected: all focused tests and the complete suite PASS.

```bash
git add assets/js/game/sink-report.js assets/js/game/main.js tests/sink-report.test.mjs
git commit -m "fix: guard throw resolution from stale sink ids"
```

---

### Task 3: Re-run the Original Reproduction

**Files:**
- No source changes expected.

**Interfaces:**
- Consumes: the fixed `createSinkTracker` public API.
- Produces: a deterministic terminal signal proving the original second score no longer occurs.

- [ ] **Step 1: Run the minimized original scenario**

Run:

```bash
node --input-type=module - <<'NODE'
import { createSinkTracker } from "./assets/js/game/sink-detector.js";

const cup = {
  id: "cup-0",
  x: 0,
  y: 0.9,
  z: -0.8,
  innerRadius: 0.054,
};
const tracker = createSinkTracker([cup], { dwellMs: 0 });

function cross(startMs) {
  tracker.sample(
    { x: 0, y: 0.92, z: -0.8, velocityY: -1 },
    startMs,
  );
  return tracker.sample(
    { x: 0, y: 0.88, z: -0.8, velocityY: -1 },
    startMs + 1,
  );
}

const first = cross(0);
tracker.removeCup(first);
const second = cross(10);

console.log(JSON.stringify({ first, second }));
if (first !== "cup-0" || second !== null) process.exitCode = 1;
NODE
```

Expected:

```text
{"first":"cup-0","second":null}
```

- [ ] **Step 2: Confirm no debug instrumentation or dirty files**

Run:

```bash
if rg -n "\\[DEBUG-" assets tests; then exit 1; fi
git diff --check
git status --short
```

Expected: no debug tags, no whitespace errors, and a clean worktree after the Task 2 commit.

---

### Task 4: Build and Publish the Fix

**Files:**
- Modify: `assets/dist/beer-pong-game.js`
- Modify: `assets/dist/beer-pong-game.js.map`
- Rebuild: `dist/`
- Inspect: `.openai/hosting.json`

**Interfaces:**
- Consumes: fixed source at the current Git HEAD.
- Produces: a rebuilt, saved, and deployed Sites version at the existing production URL.

- [ ] **Step 1: Build and retest**

Run:

```bash
npm run build
npm test
git diff --check
```

Expected: build succeeds, the complete test suite passes, and no whitespace errors are reported.

- [ ] **Step 2: Commit rebuilt artifacts**

```bash
git add assets/dist/beer-pong-game.js assets/dist/beer-pong-game.js.map
git commit -m "build: bundle removed cup stall fix"
```

- [ ] **Step 3: Publish the exact committed source**

Read `.openai/hosting.json` and confirm project ID `appgprj_6a64221ec290819190990ad6ea5ec7a3`. Push the exact current branch head using a short-lived Sites source credential, package the existing `dist/` with the Sites packaging helper, save one version with the pushed commit SHA, and deploy that saved version with owner-only access. Do not call `create_site`.

- [ ] **Step 4: Poll deployment to completion**

Poll the returned deployment ID until terminal success.

Expected production URL:

```text
https://beer-pong-arcade.trueman-fang.chatgpt.site
```

---

## Completion Criteria

- The original two-crossing reproduction returns `{"first":"cup-0","second":null}`.
- Removed cups are skipped by future sink samples.
- Full rack reset restores all cup eligibility.
- Invalid sink IDs resolve as ordinary misses and cannot escape the animation loop.
- `physics.removeCup()` remains strict for unknown IDs.
- Every automated test passes.
- Rebuilt artifacts are committed.
- The fix is deployed to the existing production site.
