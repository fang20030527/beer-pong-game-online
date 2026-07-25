export function createGameShellController({
  host,
  status,
  fallback,
  loading,
  retryButton,
  fullscreenButton,
  mount,
  fullscreenEnabled = Boolean(globalThis.document?.fullscreenEnabled),
}) {
  let runtime = null;

  async function start() {
    fullscreenButton.hidden =
      !fullscreenEnabled || typeof host.requestFullscreen !== "function";
    status.textContent = "Loading local WebGL game…";
    loading.hidden = false;
    fallback.hidden = true;
    retryButton.hidden = true;

    try {
      runtime?.destroy?.();
      runtime = await mount(host);
      loading.hidden = true;
      status.textContent = "Live / Practice";
      return true;
    } catch {
      loading.hidden = true;
      fallback.hidden = false;
      retryButton.hidden = false;
      status.textContent = "The game could not start on this device.";
      return false;
    }
  }

  async function enterFullscreen() {
    if (!fullscreenEnabled || typeof host.requestFullscreen !== "function") {
      return false;
    }
    await host.requestFullscreen();
    return true;
  }

  return {
    start,
    enterFullscreen,
    destroy() {
      runtime?.destroy?.();
      runtime = null;
    },
  };
}
