# Beer Pong WebGL Remake Design

Date: 2026-07-25  
Status: Approved design; awaiting written-spec review

## 1. Goal

Replace the current third-party Beer Pong iframe on the existing website with an original, mobile-first WebGL throwing game inspired by the linked SplashingSpray title.

The first release is a focused throwing-practice experience. It reproduces the recognizable first-person table view, charge-and-release throw, ball physics, cup collisions, and sink feedback without copying the original game's code, models, textures, characters, interface, music, or other assets.

## 2. Confirmed Product Decisions

- The new game replaces the iframe inside the current homepage game shell.
- The existing homepage, navigation, SEO guide, supporting pages, analytics, and overall site structure remain.
- The first release contains the core throwing loop only.
- AI opponents, alternating turns, drunkenness effects, and a full match are deferred.
- Mobile landscape is the primary play surface; desktop is adapted second.
- The visual direction is an original recreation of the source game's worn bar atmosphere.
- Three.js provides WebGL rendering and Rapier provides rigid-body physics.
- The first release has original or programmatic effects but no background music.

## 3. Player Experience

### Start

The game shell displays a lightweight loading screen while the renderer, physics engine, and scene initialize. Input remains disabled until initialization succeeds.

In portrait orientation, a phone shows a rotate-device overlay and pauses the game. Entering landscape dismisses the overlay and resumes play.

### Practice Loop

1. Ten red cups appear in a triangular rack at the far end of the table.
2. A ball appears in front of the first-person camera.
3. The player adjusts direction and launch angle.
4. The player holds the power control and releases it to throw.
5. The ball follows rigid-body physics and may collide with the table, rims, or cup walls.
6. A successful sink removes the target cup after a short confirmation effect.
7. A miss, settled ball, out-of-bounds ball, or timed-out throw returns a new ball to the ready position.
8. Clearing all ten cups shows the number of throws and hit rate, with an option to reset the rack.

The game tracks only the current browser session. It does not add accounts, leaderboards, or persistent scores.

## 4. Controls

### Mobile

- Drag an open area of the view to adjust yaw and launch angle.
- Hold the large power button in the lower-right corner to charge.
- Release the button to throw immediately.
- Ignore additional pointers during an active charge or throw.
- Use sufficiently large controls and safe-area insets for phones with display cutouts.
- Offer independent sound and vibration toggles.

Separating aiming from charging avoids asking one finger to perform two conflicting gestures.

### Desktop

- Drag the mouse to adjust aim.
- Hold and release the primary mouse button or Space to charge and throw.
- Escape pauses or resumes the game.
- All visible controls remain keyboard reachable.

Input adapters emit the same normalized aim and charge actions, so gameplay logic does not depend on the input device.

## 5. Architecture

The homepage keeps its existing semantic HTML and content. The iframe is replaced by a canvas host, loading surface, HUD, orientation overlay, and accessible fallback.

The game is separated into modules with narrow responsibilities:

### Bootstrap

Locates the game host, initializes dependencies in order, connects browser lifecycle events, and reports loading or fatal errors to the shell.

### Renderer

Owns the Three.js scene, camera, lighting, materials, render loop, resize behavior, and quality settings. It consumes game-state snapshots but does not decide scoring.

### Physics

Owns the Rapier world, fixed-timestep simulation, ball body, static table geometry, cup colliders, and out-of-bounds checks. Rendering interpolates between physics steps.

### Input

Converts touch, pointer, mouse, and keyboard events into normalized aim deltas, charge state, pause actions, and UI toggles. It prevents scrolling or browser gestures only inside the active game controls.

### Game State

Runs an explicit state machine:

`loading → ready → aiming → charging → ball-in-flight → resolving → ready`

It also handles `paused`, `rack-cleared`, and `fatal-error` states. Only this module increments throw counts, removes cups, resets balls, and decides when a rack is cleared.

### HUD

Displays remaining cups, throws, hit rate, the power meter, pause state, and end-of-rack result. It receives state updates and sends semantic player actions back to the game state module.

### Audio and Haptics

Produces original or programmatic table impacts, cup impacts, and sink confirmation. Effects respect the mute setting, reduced-motion preferences where relevant, and browser rules requiring interaction before audio playback.

The game is built as a separate browser bundle so the rest of the static website does not need to become a client application.

## 6. Physics and Sink Detection

- Rapier advances at a fixed timestep independent of display refresh rate.
- The ball uses a spherical dynamic rigid body with tuned restitution, friction, damping, and continuous collision detection.
- The table and room boundaries use static colliders.
- Each cup uses a lightweight compound collider that leaves the opening physically accessible.
- The visual cup mesh is separate from its collider so art can change without changing game rules.
- A candidate sink begins when the descending ball center crosses the rim plane inside the cup's inner radius.
- A sink is confirmed when the ball remains inside the cup volume for a short dwell period.
- A side collision, upward crossing, or brief rim pass does not count as a sink.
- Every throw has a maximum duration and a bounded play volume. Either condition can move the game to resolution safely.

Physics constants live in one configuration module and are tuned through repeatable test scenes rather than scattered through rendering code.

## 7. Visual and Audio Direction

The camera looks down a long wooden table toward the rack. The surrounding room uses original simplified geometry for worn sofas, wood walls, a bar counter, stools, and bottle silhouettes. Warm practical lighting and neutral gray flooring establish a familiar basement-bar mood.

The art is semi-realistic and low-poly rather than photorealistic. This preserves clarity and performance on a small screen while leaving enough environmental detail to evoke the source composition.

The HUD uses restrained cream and beer-gold accents. It does not reproduce the source game's player portraits, beer counters, typography, or interface layout.

Feedback includes:

- a clear but compact power meter;
- a subtle camera follow during the throw;
- short haptic feedback for a strong rim impact on supported phones;
- a stronger sink cue using brief highlight and controlled slow motion;
- distinct table, cup, and sink sounds; and
- no background music in the first release.

Reduced-motion mode disables camera embellishment and slow motion while retaining essential state feedback.

## 8. Responsive and Performance Design

Landscape phones are the baseline. Primary checks use 740×360 and 844×390 viewports, followed by tablet and desktop checks at 1024×768 and 1440×900.

The renderer caps device pixel ratio on mobile, limits realtime shadows, and uses simple materials and geometry. Quality adaptation may reduce pixel density, shadow quality, antialiasing, and background detail when sustained frame time is poor. It must not change physics constants or scoring.

The game pauses when the page becomes hidden or the device moves to portrait orientation. Resize and orientation changes update the camera and renderer without resetting the current rack.

## 9. Data Flow

Pointer or keyboard events enter through the input adapter. Normalized actions update the state machine. A released charge creates a launch command, which the physics module applies to the ready ball. Physics emits bounded collision and position observations. The game-state module converts those observations into miss, sink, or continue decisions. The renderer and HUD then display the resulting immutable state snapshot.

Rendering and audio cannot directly alter scoring. Physics cannot remove cups without a state-machine decision.

## 10. Failure Handling

- Unsupported WebGL or WASM: show a compatibility message and a link to the source game's itch.io page.
- Asset or initialization failure: stop loading, preserve the rest of the homepage, and show a retry action.
- WebGL context loss: pause immediately and attempt a controlled renderer restoration without changing the rack.
- Background tab or portrait orientation: pause simulation and audio.
- Stuck or escaped ball: resolve the throw using timeout and play-volume bounds.
- Audio blocked by the browser: keep gameplay working and start audio only after a permitted player gesture.
- Quality degradation: lower rendering cost progressively without changing the game state or physics result.

## 11. Accessibility

- The canvas has an accessible name and concise control instructions.
- Loading, pause, failure, remaining-cup, and rack-cleared messages are represented in nearby semantic HTML.
- HUD buttons meet touch-size and color-contrast requirements.
- Keyboard focus is visible and follows a predictable order.
- Sound and vibration are supplementary, never the only indication of a hit or sink.
- Reduced-motion preferences disable nonessential motion.

The real-time aiming task remains visual, but all non-gameplay controls and essential state changes are exposed outside the canvas.

## 12. Testing and Validation

Automated tests cover:

- input normalization and charge-to-force mapping;
- valid and invalid state-machine transitions;
- throw counting and rack clearing;
- sink-candidate and sink-confirmation rules;
- ball timeout and out-of-bounds resolution;
- pause, resume, orientation, and visibility transitions; and
- quality-level selection without physics changes.

Browser checks cover:

- touch aiming, charging, release, pause, and reset on phone-sized landscape viewports;
- portrait rotation handling;
- desktop mouse and keyboard controls;
- loading, retry, and unsupported-capability fallbacks;
- canvas and HUD resizing without horizontal overflow;
- sound, vibration, and reduced-motion settings;
- stable ball, table, rim, and cup collisions; and
- preservation of the existing homepage navigation, content, legal links, metadata, and analytics.

## 13. Acceptance Criteria

The release is complete when:

- the homepage no longer depends on the third-party game iframe;
- a landscape-phone player can aim, charge, throw, miss, sink cups, clear the rack, and restart;
- a desktop player can complete the same loop with mouse or keyboard;
- ball movement, bounce, cup contact, and sink decisions are consistent and believable;
- all ten cups can be cleared without a stuck game state;
- orientation changes and backgrounding pause safely without resetting progress;
- mobile quality adaptation preserves gameplay behavior;
- unsupported-device and initialization failures leave the website usable;
- no source-game assets or code are shipped; and
- the existing site tests plus the new game tests pass.

## 14. Out of Scope

- AI opponents or local multiplayer
- Alternating player turns
- Drunkenness simulation
- Player avatars or character animation
- Accounts, leaderboards, achievements, or persistent scores
- Background music
- Photorealistic asset production
- Copying or extracting source-game assets, code, or branded interface elements

