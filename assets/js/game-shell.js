export function createGameShellController({
  shell,
  frame,
  status,
  fallback,
  fullscreenButton,
  setTimer = globalThis.setTimeout,
  clearTimer = globalThis.clearTimeout,
  fullscreenEnabled = Boolean(globalThis.document?.fullscreenEnabled),
}) {
  let timerId;

  function markSlow() {
    status.textContent = "Game connection is taking longer than expected.";
    fallback.hidden = false;
  }

  function markLoaded() {
    clearTimer(timerId);
    status.textContent = "Live / Browser";
    fallback.hidden = true;
  }

  function start() {
    fullscreenButton.hidden = !fullscreenEnabled || typeof shell.requestFullscreen !== "function";
    frame.addEventListener("load", markLoaded);
    timerId = setTimer(markSlow, 12_000);
  }

  async function enterFullscreen() {
    if (!fullscreenEnabled || typeof shell.requestFullscreen !== "function") {
      return false;
    }

    await shell.requestFullscreen();
    return true;
  }

  return { start, markLoaded, enterFullscreen };
}
