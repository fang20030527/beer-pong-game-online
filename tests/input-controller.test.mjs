import assert from "node:assert/strict";
import test from "node:test";
import { createInputController } from "../assets/js/game/input-controller.js";

function collectActions() {
  const actions = [];
  return { actions, emit: (action) => actions.push(action) };
}

test("dragging the aim surface emits normalized aim deltas", () => {
  const output = collectActions();
  const input = createInputController({ emit: output.emit });

  input.handlePointerDown({ pointerId: 1, clientX: 100, clientY: 100 });
  input.handlePointerMove({
    pointerId: 1,
    clientX: 140,
    clientY: 80,
    preventDefault() {},
  });

  assert.deepEqual(output.actions, [
    { type: "AIM_DELTA", yaw: 0.06, pitch: 0.03 },
  ]);
});

test("HUD controls do not start an aiming gesture", () => {
  const output = collectActions();
  const capturedPointers = [];
  const input = createInputController({
    emit: output.emit,
    aimSurface: {
      setPointerCapture(pointerId) {
        capturedPointers.push(pointerId);
      },
    },
  });

  input.handlePointerDown({
    pointerId: 3,
    clientX: 100,
    clientY: 100,
    target: { closest: () => ({ tagName: "BUTTON" }) },
  });
  input.handlePointerMove({
    pointerId: 3,
    clientX: 140,
    clientY: 80,
    preventDefault() {},
  });

  assert.deepEqual(capturedPointers, []);
  assert.deepEqual(output.actions, []);
});

test("one pointer exclusively owns a charge gesture", () => {
  const output = collectActions();
  const input = createInputController({ emit: output.emit });
  const event = (pointerId) => ({
    pointerId,
    preventDefault() {},
    stopPropagation() {},
  });

  input.handleChargeStart(event(7));
  input.handleChargeStart(event(8));
  input.handleChargeEnd(event(8));
  input.handleChargeEnd(event(7));

  assert.deepEqual(output.actions, [
    { type: "START_CHARGE" },
    { type: "RELEASE_THROW" },
  ]);
});

test("Space starts and releases desktop charging", () => {
  const output = collectActions();
  const input = createInputController({ emit: output.emit });

  input.handleKeyDown({
    code: "Space",
    repeat: false,
    preventDefault() {},
  });
  input.handleKeyUp({ code: "Space", preventDefault() {} });

  assert.deepEqual(output.actions, [
    { type: "START_CHARGE" },
    { type: "RELEASE_THROW" },
  ]);
});
