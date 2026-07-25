export function shouldPauseForPortrait({ width, height }) {
  return width <= 760 && height > width;
}

export function createLifecycleController({
  emit,
  orientationTarget = globalThis.window,
  visibilityTarget = globalThis.document,
  keyTarget = globalThis.window,
  isPortrait = () => shouldPauseForPortrait({
    width: globalThis.innerWidth,
    height: globalThis.innerHeight,
  }),
  isHidden = () => Boolean(globalThis.document?.hidden),
} = {}) {
  let portraitOverride;
  let hiddenOverride;
  let manualPause = false;
  let contextLost = false;
  let lastReason = null;

  const portrait = () => portraitOverride ?? isPortrait();
  const hidden = () => hiddenOverride ?? isHidden();

  function currentReason() {
    if (manualPause) return "manual";
    if (contextLost) return "context-lost";
    if (portrait()) return "portrait";
    if (hidden()) return "hidden";
    return null;
  }

  function sync() {
    const reason = currentReason();
    if (reason === lastReason) return;
    lastReason = reason;
    emit(reason ? { type: "PAUSE", reason } : { type: "RESUME" });
  }

  function toggleManualPause() {
    manualPause = !manualPause;
    sync();
  }

  function handleKeyDown(event) {
    if (event.code !== "Escape") return;
    event.preventDefault?.();
    toggleManualPause();
  }

  return {
    sync,
    toggleManualPause,
    handleKeyDown,
    attach() {
      orientationTarget?.addEventListener("resize", sync);
      orientationTarget?.addEventListener("orientationchange", sync);
      visibilityTarget?.addEventListener("visibilitychange", sync);
      keyTarget?.addEventListener("keydown", handleKeyDown);
      sync();
    },
    detach() {
      orientationTarget?.removeEventListener("resize", sync);
      orientationTarget?.removeEventListener("orientationchange", sync);
      visibilityTarget?.removeEventListener("visibilitychange", sync);
      keyTarget?.removeEventListener("keydown", handleKeyDown);
    },
    setPortraitForTest(value) {
      portraitOverride = value;
    },
    setHiddenForTest(value) {
      hiddenOverride = value;
    },
    setContextLost(value) {
      contextLost = Boolean(value);
      sync();
    },
  };
}
