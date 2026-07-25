# Beer Pong Higher Camera Angle Design

## Goal

Make the game camera moderately more top-down so the enlarged cup openings and
the full rack are easier to read on a phone, while preserving the original
first-person throwing perspective and existing game difficulty.

## Approved Direction

Use the selected **B — moderate top-down** composition.

- Raise the camera from `y = 1.16` to `y = 1.32`.
- Keep the camera at `z = 1.55`.
- Keep the perspective field of view at `54` degrees.
- Lower the initial and animated look targets so the view stays between 12 and
  14 degrees downward during aiming and ordinary ball flight.
- Do not change ball physics, cup geometry, rack layout, input sensitivity,
  throw power, HUD layout, or responsive breakpoints.

## Camera Architecture

`assets/js/game/scene-renderer.js` remains the sole owner of visual camera
behavior. A small immutable camera-view configuration near the renderer
constants will hold the approved position and look-target values, avoiding
unrelated changes to the shared gameplay configuration.

The renderer will use the same values for both camera initialization and
per-frame camera tracking:

- Initial look target: `(0, 0.76, -0.75)`.
- Ready and aiming target height: `0.72 + aim.pitch * 0.12`.
- Ball-follow target height:
  `0.78 + max(0, ballY - 0.84) * 0.05`.
- Existing horizontal follow behavior and target `z = -0.75` stay unchanged.

Reduced-motion mode will keep the approved static view because it skips camera
tracking after initialization.

## User Experience

The farther rows and individual cup openings should be visibly easier to
distinguish in portrait-first mobile play. The table should occupy slightly
more of the lower viewport, but the room, throwing ball, aim guide, and HUD must
remain visible and unclipped.

The moderate angle deliberately stops short of a board-game or overhead view.
Depth cues must remain strong enough for the player to judge throwing distance.

## Testing

Add a small camera-view module or exported pure helper that can be tested
without constructing WebGL. Tests will lock:

- camera position `(0, 1.32, 1.55)`;
- field of view `54`;
- static target `(0, 0.76, -0.75)`;
- aiming and ball-follow target-height formulas;
- an aiming downward angle between 12 and 14 degrees;
- unchanged horizontal follow behavior.

Run the full test suite, production build, and whitespace/debug checks. The
existing physics, scoring, removed-cup, mobile-quality, and input tests must
continue to pass.

## Release

Rebuild the browser bundle and deploy the exact committed source to the
existing Sites project. Do not create a new site or change its URL or access
configuration.
