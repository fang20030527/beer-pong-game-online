# Embedded Beer Pong cross-device QA report

Date: 2026-07-25

## Scope

Validated the native WebGL canvas embedded in the website. The game remains a
first-party canvas experience and is not loaded through an iframe.

## Automated coverage

- Full suite: 83 tests passed, 0 failed.
- The regression suite covers the approved camera, larger cup opening,
  forgiving throw settings, removed-cup recovery, input, lifecycle, physics,
  and the responsive embedded stage.
- The new responsive regression asserts that the game stage can shrink with a
  phone-width aspect-ratio shell.

## Desktop browser — 1440 × 900

- `Live / Practice` loaded successfully.
- WebGL canvas rendered at 1178 × 661.75 CSS pixels.
- No horizontal page overflow.
- Ten cups were present at the start of the rack.
- Space released a throw and incremented Throws from 0 to 1.
- Pause and Resume both worked and restored the in-flight round.
- No browser console errors were observed.

## Phone portrait — 390 × 844

- The rotate-to-landscape prompt appeared as intended.
- The outer shell was 366 × 205.875 CSS pixels.
- The stage and canvas both shrank to 364 × 203.875 CSS pixels.
- No game content was clipped and no horizontal page overflow occurred.
- Ten cups remained available.

### Issue found and fixed

The stage previously had a fixed 260-pixel minimum height. At phone width, that
exceeded the 205.875-pixel aspect-ratio shell and clipped about 55 pixels of the
game. The stage can now shrink with the shell while desktop dimensions remain
unchanged.

## Phone landscape — 844 × 390

- The rotate prompt was hidden.
- The WebGL canvas rendered at 830 × 338.398 CSS pixels and fit within the
  initial viewport.
- Cups, Throws, Accuracy, Pause, Sound, Vibration, aim guidance, and the Hold
  control were present.
- The Hold control released a throw and incremented Throws from 0 to 1.
- Drag input was accepted on the aim surface.
- No horizontal page overflow or browser console errors were observed.

## Result

Passed. The embedded game operates on desktop and phone layouts, and the
portrait clipping regression is fixed.
