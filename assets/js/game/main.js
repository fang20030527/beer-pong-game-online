import { createEffects } from "./effects.js";
import { GAME_CONFIG } from "./config.js";
import {
  PHASES,
  createInitialGameState,
  elapsedToCharge,
  reduceGame,
} from "./game-state.js";
import { createHud } from "./hud.js";
import { createInputController } from "./input-controller.js";
import { createLifecycleController } from "./lifecycle-controller.js";
import { createPhysicsWorld } from "./physics-world.js";
import {
  nextQuality,
  selectInitialQuality,
} from "./quality.js";
import { createRackPositions } from "./rack-layout.js";
import { createSceneRenderer } from "./scene-renderer.js";
import { createSinkTracker } from "./sink-detector.js";
import {
  SINK_REPORT_STATUS,
  classifySinkReport,
} from "./sink-report.js";

function requireElement(host, selector) {
  const element = host.querySelector(selector);
  if (!element) throw new Error(`Missing game element: ${selector}`);
  return element;
}

function createCupVolumes() {
  return createRackPositions().map((cup) => ({
    ...cup,
    y: cup.y + GAME_CONFIG.cup.height,
    innerRadius: GAME_CONFIG.sink.innerRadius,
  }));
}

function ballSpeed(ball) {
  return Math.hypot(
    ball.velocity.x,
    ball.velocity.y,
    ball.velocity.z,
  );
}

async function mount(host) {
  if (!host) throw new Error("Game host is required.");

  const canvas = requireElement(host, "[data-game-canvas]");
  const stage = requireElement(host, "[data-game-stage]");
  const physics = await createPhysicsWorld();
  const reducedMotion = matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  let quality = selectInitialQuality({
    mobile: matchMedia("(pointer: coarse)").matches,
    devicePixelRatio: window.devicePixelRatio || 1,
  });
  const sceneRenderer = createSceneRenderer({
    canvas,
    host: stage,
    quality,
    reducedMotion,
  });
  const effects = createEffects();
  const sinkTracker = createSinkTracker(createCupVolumes());
  const hud = createHud({
    cups: requireElement(host, "[data-cups-left]"),
    throws: requireElement(host, "[data-throws]"),
    accuracy: requireElement(host, "[data-accuracy]"),
    power: requireElement(host, "[data-power]"),
    status: requireElement(host, "[data-game-live-status]"),
    rotateOverlay: requireElement(host, "[data-rotate-overlay]"),
    pauseOverlay: requireElement(host, "[data-pause-overlay]"),
    resultDialog: requireElement(host, "[data-result]"),
    resultText: requireElement(host, "[data-result-text]"),
    chargeButton: requireElement(host, "[data-charge]"),
    pauseButton: requireElement(host, "[data-pause]"),
    resumeButton: requireElement(host, "[data-resume]"),
    resetButton: requireElement(host, "[data-reset]"),
    muteButton: requireElement(host, "[data-mute]"),
    hapticsButton: requireElement(host, "[data-haptics]"),
  });

  let state = createInitialGameState();
  let running = true;
  let animationFrameId = 0;
  let previousTime = performance.now();
  let flightStartedAt = 0;
  let chargeStartedAt = 0;
  let pauseStartedAt = 0;
  let frameSamples = [];

  function resetRack() {
    physics.resetRack();
    sceneRenderer.resetRack();
    sinkTracker.reset();
  }

  function commit(action) {
    const previousState = state;
    state = reduceGame(state, action);

    if (
      action.type === "START_CHARGE"
      && state.phase === PHASES.CHARGING
      && previousState.phase !== PHASES.CHARGING
    ) {
      chargeStartedAt = performance.now();
    }

    if (
      action.type === "RELEASE_THROW"
      && state.phase === PHASES.BALL_IN_FLIGHT
      && previousState.phase === PHASES.CHARGING
    ) {
      flightStartedAt = performance.now();
      physics.launch({
        ...state.aim,
        speed: state.launchSpeed,
      });
    }

    if (
      state.phase === PHASES.PAUSED
      && previousState.phase !== PHASES.PAUSED
    ) {
      pauseStartedAt = performance.now();
    }

    if (
      action.type === "RESUME"
      && previousState.phase === PHASES.PAUSED
      && state.phase !== PHASES.PAUSED
    ) {
      const pausedFor = performance.now() - pauseStartedAt;
      if (state.phase === PHASES.BALL_IN_FLIGHT) {
        flightStartedAt += pausedFor;
      }
      if (state.phase === PHASES.CHARGING) {
        chargeStartedAt += pausedFor;
      }
    }

    if (action.type === "RESET_RACK") resetRack();
    hud.render(state);
  }

  const lifecycle = createLifecycleController({ emit: commit });
  const input = createInputController({
    aimSurface: stage,
    chargeButton: requireElement(host, "[data-charge]"),
    emit: commit,
  });
  hud.bind({
    onPause: () => lifecycle.toggleManualPause(),
    onReset: () => commit({ type: "RESET_RACK" }),
    onMute: (muted) => effects.setMuted(muted),
    onHaptics: (enabled) => effects.setHapticsEnabled(enabled),
  });

  const onResize = () => sceneRenderer.resize();
  const onContextLost = (event) => {
    event.preventDefault();
    lifecycle.setContextLost(true);
  };
  const onContextRestored = () => {
    sceneRenderer.resize();
    lifecycle.setContextLost(false);
  };

  window.addEventListener("resize", onResize);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  input.attach();
  lifecycle.attach();
  sceneRenderer.resize();
  hud.render(state);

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

  function updateQuality(deltaMs) {
    frameSamples.push(deltaMs);
    if (frameSamples.length < 180) return;

    const averageFrameMs =
      frameSamples.reduce((sum, value) => sum + value, 0)
      / frameSamples.length;
    const candidate = nextQuality(quality, averageFrameMs);
    if (candidate !== quality) {
      quality = candidate;
      sceneRenderer.applyQuality(quality);
    }
    frameSamples = [];
  }

  function frame(now) {
    if (!running) return;

    const deltaSeconds = Math.min(
      (now - previousTime) / 1_000,
      0.1,
    );
    previousTime = now;

    if (state.phase === PHASES.CHARGING) {
      commit({
        type: "SET_CHARGE",
        charge: elapsedToCharge(now - chargeStartedAt),
      });
    }

    let observation = {
      ball: physics.getBallSample(),
      outOfBounds: false,
      impactStrength: 0,
      steps: 0,
    };

    if (state.phase === PHASES.BALL_IN_FLIGHT) {
      observation = physics.step(deltaSeconds);
      if (observation.impactStrength >= 0.25) {
        effects.playImpact(observation.impactStrength);
      }
      resolveThrow(observation, now);
    }

    updateQuality(deltaSeconds * 1_000);
    sceneRenderer.render({
      ball: observation.ball,
      aim: state.aim,
      charge: state.charge,
      phase: state.phase,
      elapsedSeconds: deltaSeconds,
    });
    animationFrameId = requestAnimationFrame(frame);
  }

  animationFrameId = requestAnimationFrame(frame);

  return {
    destroy() {
      running = false;
      cancelAnimationFrame(animationFrameId);
      input.detach();
      lifecycle.detach();
      hud.destroy();
      physics.dispose();
      sceneRenderer.dispose();
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
    },
  };
}

globalThis.BeerPongGame = Object.freeze({ mount });
