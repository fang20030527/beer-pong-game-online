import { PHASES } from "./game-state.js";

function bindListener(listeners, element, type, handler) {
  element?.addEventListener(type, handler);
  listeners.push(() => element?.removeEventListener(type, handler));
}

function calculateAccuracy(state) {
  if (!state.throws) return 0;
  return Math.round((state.sinks / state.throws) * 100);
}

function describeStatus(state) {
  if (state.lastResult === "sink") return "Cup sunk";
  if (state.lastResult === "miss") return "Miss — ready for the next throw";
  if (state.pauseReason === "portrait") return "Rotate device to continue";
  if (state.pauseReason === "context-lost") return "Graphics paused";
  return state.phase.replaceAll("-", " ");
}

export function createHud({
  cups,
  throws,
  accuracy,
  power,
  status,
  rotateOverlay,
  pauseOverlay,
  resultDialog,
  resultText,
  chargeButton,
  pauseButton,
  resumeButton,
  resetButton,
  muteButton,
  hapticsButton,
}) {
  let listeners = [];
  let muted = false;
  let hapticsEnabled = true;

  function bind({ onPause, onReset, onMute, onHaptics }) {
    bindListener(listeners, pauseButton, "click", onPause);
    bindListener(listeners, resumeButton, "click", onPause);
    bindListener(listeners, resetButton, "click", onReset);
    bindListener(listeners, muteButton, "click", () => {
      muted = !muted;
      muteButton.setAttribute("aria-pressed", String(muted));
      muteButton.textContent = muted ? "Sound off" : "Sound on";
      onMute(muted);
    });
    bindListener(listeners, hapticsButton, "click", () => {
      hapticsEnabled = !hapticsEnabled;
      hapticsButton.setAttribute(
        "aria-pressed",
        String(!hapticsEnabled),
      );
      hapticsButton.textContent = hapticsEnabled
        ? "Vibration on"
        : "Vibration off";
      onHaptics(hapticsEnabled);
    });
  }

  function render(state) {
    const hitRate = calculateAccuracy(state);
    cups.textContent = String(state.remainingCupIds.length);
    throws.textContent = String(state.throws);
    accuracy.textContent = `${hitRate}%`;
    power.style.setProperty("--power", String(state.charge));
    power.setAttribute(
      "aria-valuenow",
      String(Math.round(state.charge * 100)),
    );

    chargeButton.disabled = ![
      PHASES.READY,
      PHASES.AIMING,
      PHASES.CHARGING,
    ].includes(state.phase);
    rotateOverlay.hidden = state.pauseReason !== "portrait";
    pauseOverlay.hidden = state.phase !== PHASES.PAUSED
      || state.pauseReason === "portrait";
    resultDialog.hidden = state.phase !== PHASES.RACK_CLEARED;

    if (state.phase === PHASES.RACK_CLEARED) {
      resultText.textContent =
        `Rack cleared in ${state.throws} throws with ${hitRate}% accuracy.`;
    }

    status.textContent = describeStatus(state);
  }

  return {
    bind,
    render,
    destroy() {
      listeners.forEach((remove) => remove());
      listeners = [];
    },
  };
}
