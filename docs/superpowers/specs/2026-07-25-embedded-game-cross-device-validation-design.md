# Embedded Beer Pong Cross-Device Validation Design

## Goal

Confirm that the Beer Pong WebGL game is embedded directly in the existing
Beer Pong Arcade homepage and works correctly on desktop and mobile browsers.
Fix only issues demonstrated by the validation.

## Approved Embed Architecture

Keep the existing native embed:

- `index.html` owns the game shell, HUD, loading state, fallback, overlays, and
  the accessible `<canvas data-game-canvas>`.
- `assets/dist/beer-pong-game.js` mounts the WebGL game into that canvas.
- `assets/js/site.js` owns page-level progressive enhancement and fullscreen.
- The game remains part of the homepage document; do not introduce an iframe
  or redirect players to a separate route.

This preserves direct touch input, keyboard input, fullscreen behavior,
accessibility relationships, and the current loading and fallback states.

## Validation Matrix

### Desktop

Test at `1440 × 900`:

- the page and game bundle load without a game fallback;
- the game reports a ready state;
- the WebGL canvas has a non-zero rendered size;
- mouse or pointer drag changes aim;
- the charge control and Space key can start and release a throw;
- pause and resume work;
- the fullscreen entry point is visible and enabled when supported;
- no horizontal page overflow or HUD clipping is present.

### Mobile Landscape

Test at `844 × 390` with touch-capable mobile emulation:

- the game starts in landscape without the rotation overlay;
- the canvas and stage remain inside the viewport;
- touch drag changes aim;
- pressing and releasing the charge button launches a throw;
- the HUD, charge button, and settings remain reachable;
- page scrolling does not steal an active aiming or charging gesture.

### Mobile Portrait

Test at `390 × 844` with touch-capable mobile emulation:

- the rotation overlay appears and pauses gameplay;
- the canvas does not create horizontal page overflow;
- changing to `844 × 390` clears the portrait pause reason and resumes the
  playable state without resetting the rack.

## Automated Coverage

Retain the current unit and HTML structure tests. Add browser-oriented smoke
coverage only for stable public behavior:

- game shell, canvas, HUD, loading state, fallback, and rotation overlay exist;
- the production bundle is loaded by the homepage;
- successful mount updates the public ready status;
- portrait pause arbitration and touch ownership remain covered by their
  existing public modules.

Do not test private Three.js or Rapier implementation details.

## Error Handling

If WebGL initialization fails, the existing fallback remains visible and the
rest of the page stays usable. Browser validation must inspect console errors
and failed first-party resource requests. Third-party analytics blocking does
not count as a game failure unless it prevents the game from starting.

Any discovered defect must first be reproduced with the smallest stable test
or deterministic browser action before changing production code.

## Release

If no defect is found, no runtime source change or deployment is required; the
existing production embed is the validated result. If a defect is fixed,
rebuild the bundle, run the complete test suite, commit the exact artifacts,
and deploy to the existing Sites project
`appgprj_6a64221ec290819190990ad6ea5ec7a3`.
