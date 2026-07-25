# Beer Pong Higher Camera Angle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Raise and retarget the Beer Pong camera to the approved moderate top-down composition without changing gameplay.

**Architecture:** Extract the renderer's camera constants and pure per-frame calculations into a focused `camera-view.js` module. The Three.js renderer consumes that tested module for initialization and animation, while all physics, input, scoring, rack, cup, and HUD code remain untouched.

**Tech Stack:** JavaScript ES modules, Three.js 0.185.1, Node.js test runner, esbuild, OpenAI Sites.

## Global Constraints

- Set the camera position to `(0, 1.32, 1.55)`.
- Keep the perspective field of view at `54` degrees.
- Set the initial target to `(0, 0.76, -0.75)`.
- Set ready and aiming target height to `0.72 + aim.pitch * 0.12`.
- Set ball-follow target height to `0.78 + max(0, ballY - 0.84) * 0.05`.
- Keep horizontal camera-position follow factors at `0.08` for the ball and `0.04` for aim.
- Keep horizontal look-target follow factors at `0.08` for the ball and `0.18` for aim.
- Keep the target depth at `z = -0.75`.
- Preserve the static approved view when reduced motion disables camera tracking.
- Do not change physics, cup geometry, rack layout, controls, throw power, HUD, or responsive breakpoints.
- Reuse Sites project ID `appgprj_6a64221ec290819190990ad6ea5ec7a3`; do not create a site.

---

## File Structure

- `assets/js/game/camera-view.js`: owns immutable camera composition values and pure per-frame follow calculations.
- `assets/js/game/scene-renderer.js`: applies the tested camera view to Three.js initialization and animation.
- `tests/camera-view.test.mjs`: locks the approved B-angle position, targets, follow behavior, and downward-angle range.
- `assets/dist/beer-pong-game.js`: rebuilt browser bundle.
- `assets/dist/beer-pong-game.js.map`: rebuilt source map.
- `dist/`: rebuilt deployable site.

---

### Task 1: Add the Tested Moderate Top-Down Camera View

**Files:**
- Create: `tests/camera-view.test.mjs`
- Create: `assets/js/game/camera-view.js`
- Modify: `assets/js/game/scene-renderer.js:360-426`

**Interfaces:**
- Produces: `CAMERA_VIEW`, an immutable camera configuration object.
- Produces: `getCameraFrame(ballSample, aim)`, returning `{ followX, target: { x, y, z } }`.
- Consumes: the existing renderer's `ballSample.position` and `aim.yaw` / `aim.pitch` values.

- [ ] **Step 1: Write the failing camera-view tests**

Create `tests/camera-view.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import {
  CAMERA_VIEW,
  getCameraFrame,
} from "../assets/js/game/camera-view.js";

test("the approved camera uses the moderate top-down composition", () => {
  assert.equal(CAMERA_VIEW.fov, 54);
  assert.deepEqual(CAMERA_VIEW.position, {
    x: 0,
    y: 1.32,
    z: 1.55,
  });
  assert.deepEqual(CAMERA_VIEW.initialTarget, {
    x: 0,
    y: 0.76,
    z: -0.75,
  });

  const depth =
    CAMERA_VIEW.position.z - CAMERA_VIEW.initialTarget.z;
  const drop =
    CAMERA_VIEW.position.y - CAMERA_VIEW.initialTarget.y;
  const angle = Math.atan2(drop, depth) * 180 / Math.PI;
  assert.ok(angle >= 12 && angle <= 14);
});

test("aiming keeps the approved downward target and horizontal follow", () => {
  const aim = { yaw: 0.2, pitch: 0.48 };
  const frame = getCameraFrame({
    position: { x: 0, y: 0.84, z: 1 },
  }, aim);

  assert.ok(
    Math.abs(frame.followX - Math.sin(aim.yaw) * 0.04) < 1e-12,
  );
  assert.deepEqual(frame.target, {
    x: Math.sin(aim.yaw) * 0.18,
    y: 0.72 + aim.pitch * 0.12,
    z: -0.75,
  });
});

test("ball flight retains the subtle horizontal and vertical follow", () => {
  const frame = getCameraFrame({
    position: { x: 0.25, y: 1.4, z: 0.5 },
  }, { yaw: 0.2, pitch: 0.48 });

  assert.equal(frame.followX, 0.25 * 0.08);
  assert.deepEqual(frame.target, {
    x: 0.25 * 0.08,
    y: 0.78 + (1.4 - 0.84) * 0.05,
    z: -0.75,
  });
});
```

- [ ] **Step 2: Run the camera-view test and verify it fails**

Run:

```bash
node --test tests/camera-view.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for
`assets/js/game/camera-view.js`.

- [ ] **Step 3: Implement the pure camera-view module**

Create `assets/js/game/camera-view.js`:

```js
export const CAMERA_VIEW = Object.freeze({
  fov: 54,
  position: Object.freeze({ x: 0, y: 1.32, z: 1.55 }),
  initialTarget: Object.freeze({ x: 0, y: 0.76, z: -0.75 }),
  targetZ: -0.75,
  aimTargetBaseY: 0.72,
  aimPitchInfluence: 0.12,
  ballTargetBaseY: 0.78,
  ballReferenceY: 0.84,
  ballHeightInfluence: 0.05,
  ballPositionFollow: 0.08,
  aimPositionFollow: 0.04,
  ballTargetFollow: 0.08,
  aimTargetFollow: 0.18,
});

export function getCameraFrame(ballSample, aim) {
  const ballInFront = ballSample.position.z < 0.84;
  const followX = ballInFront
    ? ballSample.position.x * CAMERA_VIEW.ballPositionFollow
    : Math.sin(aim.yaw) * CAMERA_VIEW.aimPositionFollow;

  return {
    followX,
    target: {
      x: ballInFront
        ? ballSample.position.x * CAMERA_VIEW.ballTargetFollow
        : Math.sin(aim.yaw) * CAMERA_VIEW.aimTargetFollow,
      y: ballInFront
        ? CAMERA_VIEW.ballTargetBaseY
          + Math.max(
            0,
            ballSample.position.y - CAMERA_VIEW.ballReferenceY,
          ) * CAMERA_VIEW.ballHeightInfluence
        : CAMERA_VIEW.aimTargetBaseY
          + aim.pitch * CAMERA_VIEW.aimPitchInfluence,
      z: CAMERA_VIEW.targetZ,
    },
  };
}
```

- [ ] **Step 4: Run the camera-view test and verify it passes**

Run:

```bash
node --test tests/camera-view.test.mjs
```

Expected: all three camera-view tests PASS.

- [ ] **Step 5: Integrate the tested view into the Three.js renderer**

Add this import to `assets/js/game/scene-renderer.js`:

```js
import {
  CAMERA_VIEW,
  getCameraFrame,
} from "./camera-view.js";
```

Replace camera initialization with:

```js
  const camera = new THREE.PerspectiveCamera(
    CAMERA_VIEW.fov,
    16 / 9,
    0.02,
    20,
  );
  camera.position.set(
    CAMERA_VIEW.position.x,
    CAMERA_VIEW.position.y,
    CAMERA_VIEW.position.z,
  );
  camera.lookAt(
    CAMERA_VIEW.initialTarget.x,
    CAMERA_VIEW.initialTarget.y,
    CAMERA_VIEW.initialTarget.z,
  );
```

Replace `updateCamera` with:

```js
  function updateCamera(ballSample, aim, elapsedSeconds) {
    if (reducedMotion) return;
    const frame = getCameraFrame(ballSample, aim);
    camera.position.x +=
      (frame.followX - camera.position.x)
      * Math.min(1, elapsedSeconds * 4);
    camera.lookAt(
      frame.target.x,
      frame.target.y,
      frame.target.z,
    );
  }
```

- [ ] **Step 6: Run focused and full regression tests**

Run:

```bash
node --test tests/camera-view.test.mjs tests/physics-world.test.mjs
npm test
git diff --check
if rg -n "\\[DEBUG-" assets tests; then exit 1; fi
```

Expected: the new tests and all existing tests PASS, no whitespace errors
appear, and no debug instrumentation remains.

- [ ] **Step 7: Commit the tested camera view**

```bash
git add \
  assets/js/game/camera-view.js \
  assets/js/game/scene-renderer.js \
  tests/camera-view.test.mjs
git commit -m "feat: raise Beer Pong camera angle"
```

---

### Task 2: Build and Publish the Approved Camera

**Files:**
- Modify: `assets/dist/beer-pong-game.js`
- Modify: `assets/dist/beer-pong-game.js.map`
- Rebuild: `dist/`
- Inspect: `.openai/hosting.json`

**Interfaces:**
- Consumes: the validated source and current Git `HEAD`.
- Produces: a saved Sites version deployed to the existing production URL.

- [ ] **Step 1: Build the production artifacts**

Run:

```bash
npm run build
npm test
git diff --check
```

Expected: the bundle and deployable site build succeed, and every automated
test passes.

- [ ] **Step 2: Commit the browser artifacts**

```bash
git add assets/dist/beer-pong-game.js assets/dist/beer-pong-game.js.map
git commit -m "build: bundle higher Beer Pong camera"
```

- [ ] **Step 3: Confirm the existing Sites project and exact source state**

Run:

```bash
sed -n '1,80p' .openai/hosting.json
git status --short
git rev-parse HEAD
```

Expected: project ID is
`appgprj_6a64221ec290819190990ad6ea5ec7a3`, the worktree is clean, and the
reported SHA is the exact validated source state.

- [ ] **Step 4: Push and package the exact committed source**

Create a short-lived write credential for project
`appgprj_6a64221ec290819190990ad6ea5ec7a3`, push `HEAD` to its configured
`main` branch with a per-command HTTP authorization header, and do not persist
the credential.

Package the same committed build:

```bash
deploy_tmp_dir=$(mktemp -d /tmp/beer-pong-camera-sites.XXXXXX)
/Users/cathug/.codex/plugins/cache/openai-bundled/sites/0.1.31/scripts/package-site.sh \
  "$PWD" \
  "$deploy_tmp_dir/beer-pong-site.tar.gz"
```

Expected: the helper prints an archive path and validates
`dist/server/index.js` plus `dist/.openai/hosting.json`.

- [ ] **Step 5: Save and deploy the version**

Call `save_site_version` with:

- project ID `appgprj_6a64221ec290819190990ad6ea5ec7a3`;
- the exact pushed `HEAD` as `commit_sha`;
- the packaged archive path.

Deploy the returned saved version with `deploy_private_site_version`, then poll
its deployment ID with `get_deployment_status` until `status` is `succeeded`.

Expected production URL:

```text
https://beer-pong-arcade.trueman-fang.chatgpt.site
```

- [ ] **Step 6: Open the deployed result and verify repository cleanliness**

Open the exact successful deployment URL for the user, then run:

```bash
git status --short
```

Expected: the production page opens and the worktree remains clean.

---

## Completion Criteria

- The static camera is at `(0, 1.32, 1.55)` and targets
  `(0, 0.76, -0.75)`.
- Aiming and ball flight preserve the approved 12–14 degree moderate downward
  view.
- Existing horizontal follow behavior remains unchanged.
- Reduced-motion mode uses the approved static view.
- Gameplay, scoring, cup geometry, controls, HUD, and mobile breakpoints remain
  unchanged.
- Every automated test passes.
- Production artifacts are rebuilt and committed.
- The exact committed source is deployed to the existing production site.
