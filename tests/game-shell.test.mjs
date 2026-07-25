import assert from "node:assert/strict";
import test from "node:test";
import { createGameShellController } from "../assets/js/game-shell.js";

function fixture({ mount, requestFullscreen } = {}) {
  const host = { requestFullscreen };
  const status = { textContent: "" };
  const fallback = { hidden: true };
  const loading = { hidden: false };
  const retryButton = { hidden: true };
  const fullscreenButton = { hidden: false };
  const controller = createGameShellController({
    host,
    status,
    fallback,
    loading,
    retryButton,
    fullscreenButton,
    mount: mount ?? (async () => ({ destroy() {} })),
    fullscreenEnabled: true,
  });

  return {
    controller,
    status,
    fallback,
    loading,
    retryButton,
    fullscreenButton,
  };
}

test("a successful local mount reports a ready practice game", async () => {
  const view = fixture();

  assert.equal(await view.controller.start(), true);
  assert.equal(view.status.textContent, "Live / Practice");
  assert.equal(view.fallback.hidden, true);
  assert.equal(view.loading.hidden, true);
});

test("a mount failure shows recovery without hiding the page", async () => {
  const view = fixture({
    mount: async () => {
      throw new Error("WebGL unavailable");
    },
  });

  assert.equal(await view.controller.start(), false);
  assert.match(view.status.textContent, /could not start/i);
  assert.equal(view.fallback.hidden, false);
  assert.equal(view.loading.hidden, true);
  assert.equal(view.retryButton.hidden, false);
});

test("fullscreen reports supported and unsupported states", async () => {
  const supported = fixture({ requestFullscreen: async () => {} });
  assert.equal(await supported.controller.enterFullscreen(), true);

  const unsupported = fixture();
  assert.equal(await unsupported.controller.enterFullscreen(), false);
});
