import assert from "node:assert/strict";
import test from "node:test";
import {
  createLifecycleController,
  shouldPauseForPortrait,
} from "../assets/js/game/lifecycle-controller.js";

test("portrait pause targets phone-width portrait viewports", () => {
  assert.equal(
    shouldPauseForPortrait({ width: 390, height: 844 }),
    true,
  );
  assert.equal(
    shouldPauseForPortrait({ width: 844, height: 390 }),
    false,
  );
  assert.equal(
    shouldPauseForPortrait({ width: 1024, height: 1200 }),
    false,
  );
});

function createFixture({ portrait = false, hidden = false } = {}) {
  const actions = [];
  const controller = createLifecycleController({
    emit: (action) => actions.push(action),
    isPortrait: () => portrait,
    isHidden: () => hidden,
  });
  return { actions, controller };
}

test("portrait and hidden reasons pause until every automatic reason clears", () => {
  const fixture = createFixture({ portrait: true });
  fixture.controller.sync();
  assert.deepEqual(fixture.actions.at(-1), {
    type: "PAUSE",
    reason: "portrait",
  });

  fixture.controller.setPortraitForTest(false);
  fixture.controller.setHiddenForTest(true);
  fixture.controller.sync();
  assert.deepEqual(fixture.actions.at(-1), {
    type: "PAUSE",
    reason: "hidden",
  });

  fixture.controller.setHiddenForTest(false);
  fixture.controller.sync();
  assert.deepEqual(fixture.actions.at(-1), { type: "RESUME" });
});

test("Escape toggles manual pause", () => {
  const fixture = createFixture();

  fixture.controller.handleKeyDown({ code: "Escape", preventDefault() {} });
  assert.deepEqual(fixture.actions.at(-1), {
    type: "PAUSE",
    reason: "manual",
  });

  fixture.controller.handleKeyDown({ code: "Escape", preventDefault() {} });
  assert.deepEqual(fixture.actions.at(-1), { type: "RESUME" });
});

test("WebGL context loss participates in pause arbitration", () => {
  const fixture = createFixture();

  fixture.controller.setContextLost(true);
  assert.deepEqual(fixture.actions.at(-1), {
    type: "PAUSE",
    reason: "context-lost",
  });

  fixture.controller.setContextLost(false);
  assert.deepEqual(fixture.actions.at(-1), { type: "RESUME" });
});
