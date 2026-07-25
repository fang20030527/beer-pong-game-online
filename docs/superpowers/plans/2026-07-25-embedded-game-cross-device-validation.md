# Embedded Beer Pong Cross-Device Validation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Verify that the native Beer Pong WebGL embed works on the existing production homepage across desktop, mobile landscape, and mobile portrait layouts.

**Architecture:** Preserve the current first-party canvas embed and validate it through its public HTML, mount, lifecycle, input, and browser-visible interfaces. Use automated tests for stable structural and control contracts, then run production browser smoke tests at exact desktop and mobile viewport sizes; change runtime code only if a failure is reproduced.

**Tech Stack:** HTML, CSS, JavaScript ES modules, Three.js 0.185.1, Rapier 3D compat 0.19.3, Node.js test runner, browser-client viewport and interaction APIs, OpenAI Sites.

## Global Constraints

- Keep the game embedded directly in `index.html` through `<canvas data-game-canvas>`.
- Keep `assets/dist/beer-pong-game.js` as the production game bundle.
- Do not introduce an iframe or redirect gameplay to another route.
- Test desktop at `1440 × 900`.
- Test mobile portrait at `390 × 844`.
- Test mobile landscape at `844 × 390`.
- Validate load, ready status, canvas dimensions, controls, pause lifecycle, fullscreen availability, portrait rotation behavior, HUD reachability, console errors, and horizontal overflow.
- Treat third-party analytics blocking as non-fatal unless it prevents the game from starting.
- Do not change runtime code unless a failed check is reproduced deterministically.
- If runtime code changes, rebuild and deploy only to Sites project `appgprj_6a64221ec290819190990ad6ea5ec7a3`.

---

## File Structure

- `index.html`: existing native game shell and production bundle loading contract.
- `assets/js/game-shell.js`: existing public mount, fallback, ready-status, and fullscreen behavior.
- `assets/js/game/input-controller.js`: existing pointer and keyboard interaction contract.
- `assets/js/game/lifecycle-controller.js`: existing portrait and visibility pause arbitration.
- `tests/content.test.mjs`: existing direct-embed and responsive-structure regression coverage.
- `tests/game-shell.test.mjs`: existing ready, fallback, and fullscreen regression coverage.
- `tests/input-controller.test.mjs`: existing pointer and keyboard regression coverage.
- `tests/lifecycle-controller.test.mjs`: existing portrait pause regression coverage.
- `docs/qa/2026-07-25-embedded-game-cross-device-report.md`: new evidence-backed desktop and mobile validation report.

---

### Task 1: Validate the Existing Native Embed Contracts

**Files:**
- Inspect: `index.html`
- Test: `tests/content.test.mjs`
- Test: `tests/game-shell.test.mjs`
- Test: `tests/input-controller.test.mjs`
- Test: `tests/lifecycle-controller.test.mjs`

**Interfaces:**
- Consumes: the homepage's public `data-*` game elements and production bundle script.
- Produces: a passing automated baseline before browser interaction begins.

- [ ] **Step 1: Run the focused embed and control tests**

Run:

```bash
node --test \
  tests/content.test.mjs \
  tests/game-shell.test.mjs \
  tests/input-controller.test.mjs \
  tests/lifecycle-controller.test.mjs
```

Expected:

- the homepage direct-canvas embed test passes;
- successful mount reports `Live / Practice`;
- mount failure keeps the page usable;
- fullscreen support is reported correctly;
- pointer drag, charge ownership, Space-key charging, and portrait lifecycle
  tests pass.

- [ ] **Step 2: Confirm the production homepage exposes the embed**

Run:

```bash
curl -fsSL https://beer-pong-arcade.trueman-fang.chatgpt.site/ |
  rg -n \
    'data-game-shell|data-game-canvas|assets/dist/beer-pong-game.js|data-rotate-overlay'
```

Expected: all four public embed markers appear in the production HTML.

- [ ] **Step 3: Confirm the production game bundle is reachable**

Run:

```bash
curl -fsSI \
  https://beer-pong-arcade.trueman-fang.chatgpt.site/assets/dist/beer-pong-game.js |
  rg -n 'HTTP/|content-type|content-length'
```

Expected: a successful HTTP status and a JavaScript-compatible content type.

- [ ] **Step 4: Run the complete automated suite**

Run:

```bash
npm test
git diff --check
if rg -n "\\[DEBUG-" assets tests; then exit 1; fi
```

Expected: all tests pass, no whitespace errors appear, and no debug
instrumentation remains.

---

### Task 2: Validate Desktop Production Gameplay

**Files:**
- No source changes expected.

**Interfaces:**
- Consumes: the production URL and its visible game-shell controls.
- Produces: desktop results for the QA report.

- [ ] **Step 1: Open production at the desktop viewport**

Use browser-client to open:

```text
https://beer-pong-arcade.trueman-fang.chatgpt.site/
```

Set the viewport capability to exactly `1440 × 900`, then wait for the page to
reach the loaded state.

Expected: the homepage opens without a browser or application error page.

- [ ] **Step 2: Verify the mounted game state**

Using stable attributes from a fresh DOM snapshot:

- assert `[data-game-status]` contains `Live / Practice`;
- assert `[data-game-fallback]` is hidden;
- assert `[data-game-load]` is hidden;
- read `[data-game-canvas]` bounds and assert width and height are both
  greater than zero;
- read `document.documentElement.scrollWidth` and `window.innerWidth`, and
  assert the document does not overflow horizontally.

Expected: all assertions pass.

- [ ] **Step 3: Verify desktop input and lifecycle**

Using the visible game stage and stable control attributes:

1. read the initial `[data-throws]` value;
2. focus the game stage and press Space to charge and release a throw;
3. wait for `[data-throws]` to increase;
4. click the unique `[data-pause]` control and assert the pause overlay becomes
   visible;
5. click the unique `[data-resume]` control and assert the pause overlay becomes
   hidden;
6. assert `[data-fullscreen]` is visible and enabled when fullscreen is
   supported.

Expected: a throw registers, pause/resume works, and the fullscreen entry is
usable.

- [ ] **Step 4: Inspect desktop console output**

Read recent browser console entries at error level after the game has mounted
and a throw has executed.

Expected: no first-party uncaught exception, WebGL context failure, missing
game asset, or Rapier initialization error appears.

---

### Task 3: Validate Mobile Portrait and Landscape Behavior

**Files:**
- No source changes expected.

**Interfaces:**
- Consumes: the same production tab with controlled viewport dimensions.
- Produces: portrait and landscape results for the QA report.

- [ ] **Step 1: Verify mobile portrait behavior**

Set the viewport to exactly `390 × 844`, then reload the production page.

Using stable attributes from a fresh DOM snapshot:

- wait for `[data-rotate-overlay]` to become visible;
- assert the overlay includes `Rotate your phone`;
- record the initial `[data-cups-left]` value;
- assert `document.documentElement.scrollWidth <= window.innerWidth`;
- assert the canvas bounds stay within the game shell.

Expected: the portrait overlay is visible, ten cups remain, and no horizontal
overflow appears.

- [ ] **Step 2: Rotate to mobile landscape**

Change the viewport to exactly `844 × 390` without reloading.

Using the current DOM:

- wait for `[data-rotate-overlay]` to become hidden;
- assert `[data-cups-left]` still matches the portrait value;
- assert `[data-game-status]` still contains `Live / Practice`;
- assert the canvas and game-stage bounds remain inside the viewport.

Expected: gameplay resumes without resetting the rack.

- [ ] **Step 3: Verify landscape pointer and charge controls**

Using the game-stage bounds:

1. perform a short horizontal pointer drag within the stage;
2. read the current `[data-throws]` value;
3. activate the unique `[data-charge]` control;
4. wait for `[data-throws]` to increase;
5. assert `[data-charge]`, `[data-pause]`, `[data-mute]`, and
   `[data-haptics]` have visible bounds inside the viewport.

Expected: the pointer gesture is accepted, a throw registers, and every
required control is reachable.

- [ ] **Step 4: Inspect mobile console output**

Read recent error-level console entries after portrait rotation and landscape
interaction.

Expected: no first-party uncaught exception, WebGL context failure, missing
game asset, or input-controller error appears.

---

### Task 4: Record Results and Handle Any Reproduced Defect

**Files:**
- Create: `docs/qa/2026-07-25-embedded-game-cross-device-report.md`
- Modify only on reproduced failure: the smallest responsible runtime or test
  file identified by diagnosis.

**Interfaces:**
- Consumes: automated, desktop, portrait, and landscape results from Tasks 1–3.
- Produces: a committed validation report and, only if necessary, a tested fix.

- [ ] **Step 1: Create the validation report**

Create `docs/qa/2026-07-25-embedded-game-cross-device-report.md` with:

```markdown
# Embedded Beer Pong Cross-Device Validation Report

## Target

- URL: https://beer-pong-arcade.trueman-fang.chatgpt.site/
- Embed: first-party WebGL canvas
- Desktop viewport: 1440 × 900
- Mobile portrait viewport: 390 × 844
- Mobile landscape viewport: 844 × 390

## Automated Validation

Record the complete test count and focused embed/control outcomes.

## Desktop Results

Record load, ready status, canvas bounds, throw, pause/resume, fullscreen
availability, overflow, and console outcome.

## Mobile Portrait Results

Record rotation overlay, rack preservation, bounds, overflow, and console
outcome.

## Mobile Landscape Results

Record resumed play, pointer gesture, charge throw, control reachability,
bounds, and console outcome.

## Defects and Fixes

State `None` when every check passes. Otherwise list each deterministic
reproduction, regression test, minimal fix, and rerun result.

## Conclusion

State whether the embedded game is ready for desktop and mobile use.
```

- [ ] **Step 2: Diagnose any failed check before changing code**

If a browser or automated check fails:

1. repeat the exact failed action once at the same viewport;
2. minimize the failure to one stable public behavior;
3. state three ranked, falsifiable hypotheses;
4. add a regression test at the closest public seam;
5. run the test and observe it fail;
6. apply the smallest responsible fix;
7. rerun the focused test and the failed browser scenario.

If every check passes, make no runtime source change.

- [ ] **Step 3: Run final validation**

Run:

```bash
npm test
git diff --check
if rg -n "\\[DEBUG-" assets tests; then exit 1; fi
```

Expected: all tests pass and the report matches the observed browser results.

- [ ] **Step 4: Commit the report and any verified fix**

When no runtime defect was found:

```bash
git add docs/qa/2026-07-25-embedded-game-cross-device-report.md
git commit -m "docs: validate embedded game across devices"
```

When a runtime defect was fixed, stage the report, regression test, responsible
source, and rebuilt bundle separately:

```bash
git add docs/qa/2026-07-25-embedded-game-cross-device-report.md tests assets/js
git commit -m "fix: keep embedded game usable across devices"
npm run build
npm test
git add assets/dist/beer-pong-game.js assets/dist/beer-pong-game.js.map
git commit -m "build: bundle cross-device embed fix"
```

- [ ] **Step 5: Publish only when runtime files changed**

If runtime or production bundle files changed, push the exact committed `HEAD`,
package `dist/`, save a Sites version, deploy it privately, and poll to
`succeeded` using project
`appgprj_6a64221ec290819190990ad6ea5ec7a3`.

If only the QA report changed, keep the current production deployment because
the validated embed is already live.

---

## Completion Criteria

- Production uses the first-party WebGL canvas embed and production bundle.
- Focused embed, mount, input, lifecycle, and complete automated tests pass.
- Desktop `1440 × 900` loads, throws, pauses, resumes, and fits the viewport.
- Mobile portrait `390 × 844` shows the rotation overlay without overflow.
- Mobile landscape `844 × 390` resumes without resetting the rack, accepts
  pointer and charge input, and keeps controls reachable.
- No first-party game error appears in the browser console.
- Every reproduced defect has a regression test and verified minimal fix.
- The evidence-backed QA report is committed.
- A deployment occurs only if runtime output changes.
