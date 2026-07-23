import assert from "node:assert/strict";
import test from "node:test";
import { createGameShellController } from "../assets/js/game-shell.js";

function fixture({ requestFullscreen } = {}) {
  const listeners = new Map();
  let timeoutCallback;
  const frame = {
    addEventListener(type, handler) {
      listeners.set(type, handler);
    },
    removeEventListener(type) {
      listeners.delete(type);
    },
  };
  const shell = { requestFullscreen };
  const status = { textContent: "" };
  const fallback = { hidden: true };
  const fullscreenButton = { hidden: false };
  const controller = createGameShellController({
    shell,
    frame,
    status,
    fallback,
    fullscreenButton,
    setTimer(callback) {
      timeoutCallback = callback;
      return 1;
    },
    clearTimer() {},
    fullscreenEnabled: true,
  });

  return {
    controller,
    status,
    fallback,
    fullscreenButton,
    listeners,
    timeout: () => timeoutCallback(),
  };
}

test("late game shows recovery state after 12 seconds", () => {
  const view = fixture();
  view.controller.start();
  view.timeout();
  assert.equal(view.status.textContent, "Game connection is taking longer than expected.");
  assert.equal(view.fallback.hidden, false);
});

test("load event clears recovery state", () => {
  const view = fixture();
  view.controller.start();
  view.timeout();
  view.listeners.get("load")();
  assert.equal(view.status.textContent, "Live / Browser");
  assert.equal(view.fallback.hidden, true);
});

test("fullscreen reports success and unsupported state", async () => {
  const supported = fixture({ requestFullscreen: async () => {} });
  assert.equal(await supported.controller.enterFullscreen(), true);

  const unsupported = fixture();
  assert.equal(await unsupported.controller.enterFullscreen(), false);
});
