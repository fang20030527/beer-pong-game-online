import { GAME_CONFIG } from "./config.js";

export const PHASES = Object.freeze({
  READY: "ready",
  AIMING: "aiming",
  CHARGING: "charging",
  BALL_IN_FLIGHT: "ball-in-flight",
  RESOLVING: "resolving",
  PAUSED: "paused",
  RACK_CLEARED: "rack-cleared",
  FATAL_ERROR: "fatal-error",
});

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function createCupIds() {
  return Array.from(
    { length: GAME_CONFIG.cupCount },
    (_, index) => `cup-${index}`,
  );
}

export function chargeToSpeed(charge) {
  const normalizedCharge = clamp(charge, 0, 1);
  const easedCharge = normalizedCharge ** GAME_CONFIG.throw.chargeExponent;
  return GAME_CONFIG.throw.minSpeed
    + (GAME_CONFIG.throw.maxSpeed - GAME_CONFIG.throw.minSpeed)
      * easedCharge;
}

export function elapsedToCharge(elapsedMs) {
  const cycleMs = GAME_CONFIG.throw.chargeCycleMs;
  const cycle = (Math.max(0, elapsedMs) % cycleMs) / cycleMs;
  return cycle <= 0.5 ? cycle * 2 : (1 - cycle) * 2;
}

export function createInitialGameState() {
  return {
    phase: PHASES.READY,
    resumePhase: null,
    pauseReason: null,
    aim: { yaw: 0, pitch: GAME_CONFIG.aim.initialPitch },
    charge: 0,
    launchSpeed: 0,
    throws: 0,
    sinks: 0,
    remainingCupIds: createCupIds(),
    lastResult: null,
    error: null,
  };
}

function updateAim(state, action) {
  if (![PHASES.READY, PHASES.AIMING].includes(state.phase)) return state;

  return {
    ...state,
    phase: PHASES.AIMING,
    aim: {
      yaw: clamp(
        state.aim.yaw + action.yaw,
        GAME_CONFIG.aim.minYaw,
        GAME_CONFIG.aim.maxYaw,
      ),
      pitch: clamp(
        state.aim.pitch + action.pitch,
        GAME_CONFIG.aim.minPitch,
        GAME_CONFIG.aim.maxPitch,
      ),
    },
  };
}

function resolveSink(state, cupId) {
  if (
    state.phase !== PHASES.RESOLVING
    || !state.remainingCupIds.includes(cupId)
  ) {
    return state;
  }

  const remainingCupIds = state.remainingCupIds.filter(
    (remainingCupId) => remainingCupId !== cupId,
  );

  return {
    ...state,
    phase: remainingCupIds.length ? PHASES.READY : PHASES.RACK_CLEARED,
    charge: 0,
    launchSpeed: 0,
    sinks: state.sinks + 1,
    remainingCupIds,
    lastResult: "sink",
  };
}

export function reduceGame(state, action) {
  switch (action.type) {
    case "AIM_DELTA":
      return updateAim(state, action);

    case "START_CHARGE":
      if (![PHASES.READY, PHASES.AIMING].includes(state.phase)) return state;
      return { ...state, phase: PHASES.CHARGING, charge: 0 };

    case "SET_CHARGE":
      if (state.phase !== PHASES.CHARGING) return state;
      return { ...state, charge: clamp(action.charge, 0, 1) };

    case "RELEASE_THROW":
      if (state.phase !== PHASES.CHARGING) return state;
      return {
        ...state,
        phase: PHASES.BALL_IN_FLIGHT,
        launchSpeed: chargeToSpeed(state.charge),
        throws: state.throws + 1,
        lastResult: null,
      };

    case "BEGIN_RESOLUTION":
      if (state.phase !== PHASES.BALL_IN_FLIGHT) return state;
      return { ...state, phase: PHASES.RESOLVING };

    case "RESOLVE_MISS":
      if (state.phase !== PHASES.RESOLVING) return state;
      return {
        ...state,
        phase: PHASES.READY,
        charge: 0,
        launchSpeed: 0,
        lastResult: "miss",
      };

    case "RESOLVE_SINK":
      return resolveSink(state, action.cupId);

    case "PAUSE":
      if (state.phase === PHASES.FATAL_ERROR) return state;
      if (state.phase === PHASES.PAUSED) {
        return { ...state, pauseReason: action.reason };
      }
      return {
        ...state,
        phase: PHASES.PAUSED,
        resumePhase: state.phase,
        pauseReason: action.reason,
      };

    case "RESUME":
      if (state.phase !== PHASES.PAUSED) return state;
      return {
        ...state,
        phase: state.resumePhase ?? PHASES.READY,
        resumePhase: null,
        pauseReason: null,
      };

    case "RESET_RACK":
      return createInitialGameState();

    case "FATAL_ERROR":
      return {
        ...state,
        phase: PHASES.FATAL_ERROR,
        error: action.message,
      };

    default:
      return state;
  }
}
