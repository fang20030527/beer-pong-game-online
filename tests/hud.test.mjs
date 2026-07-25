import assert from "node:assert/strict";
import test from "node:test";
import { createHud } from "../assets/js/game/hud.js";
import { createInitialGameState, PHASES } from "../assets/js/game/game-state.js";

function element() {
  const listeners = new Map();
  return {
    textContent: "",
    hidden: false,
    disabled: false,
    style: { setProperty(name, value) { this[name] = value; } },
    attributes: new Map(),
    addEventListener(type, handler) { listeners.set(type, handler); },
    removeEventListener(type) { listeners.delete(type); },
    setAttribute(name, value) { this.attributes.set(name, value); },
    click() { listeners.get("click")?.(); },
  };
}

function fixture() {
  const elements = {
    cups: element(),
    throws: element(),
    accuracy: element(),
    power: element(),
    status: element(),
    rotateOverlay: element(),
    pauseOverlay: element(),
    resultDialog: element(),
    resultText: element(),
    chargeButton: element(),
    pauseButton: element(),
    resumeButton: element(),
    resetButton: element(),
    muteButton: element(),
    hapticsButton: element(),
  };
  return { elements, hud: createHud(elements) };
}

test("HUD renders current statistics and portrait state", () => {
  const { elements, hud } = fixture();
  hud.render({
    ...createInitialGameState(),
    phase: PHASES.PAUSED,
    pauseReason: "portrait",
    throws: 4,
    sinks: 2,
    remainingCupIds: ["cup-0", "cup-1"],
    charge: 0.6,
  });

  assert.equal(elements.cups.textContent, "2");
  assert.equal(elements.throws.textContent, "4");
  assert.equal(elements.accuracy.textContent, "50%");
  assert.equal(elements.power.style["--power"], "0.6");
  assert.equal(elements.rotateOverlay.hidden, false);
  assert.equal(elements.pauseOverlay.hidden, true);
  assert.equal(elements.chargeButton.disabled, true);
});

test("sound and vibration controls toggle independently", () => {
  const { elements, hud } = fixture();
  const changes = [];
  hud.bind({
    onPause() {},
    onReset() {},
    onMute: (value) => changes.push(["mute", value]),
    onHaptics: (value) => changes.push(["haptics", value]),
  });

  elements.muteButton.click();
  elements.hapticsButton.click();

  assert.deepEqual(changes, [["mute", true], ["haptics", false]]);
  assert.equal(elements.muteButton.textContent, "Sound off");
  assert.equal(elements.hapticsButton.textContent, "Vibration off");
});

test("pause and resume controls share the lifecycle action", () => {
  const { elements, hud } = fixture();
  let toggles = 0;
  hud.bind({
    onPause: () => { toggles += 1; },
    onReset() {},
    onMute() {},
    onHaptics() {},
  });

  elements.pauseButton.click();
  elements.resumeButton.click();

  assert.equal(toggles, 2);
});
