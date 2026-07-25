import assert from "node:assert/strict";
import test from "node:test";
import { createEffects } from "../assets/js/game/effects.js";

test("sound and vibration settings remain independent", () => {
  const tones = [];
  const vibrations = [];
  const effects = createEffects({
    tone: (...args) => tones.push(args),
    vibrate: (pattern) => vibrations.push(pattern),
  });

  effects.setMuted(true);
  effects.playImpact(0.8);
  assert.deepEqual(tones, []);
  assert.deepEqual(vibrations, [12]);

  effects.setMuted(false);
  effects.setHapticsEnabled(false);
  effects.playSink();
  assert.equal(tones.length, 1);
  assert.deepEqual(vibrations, [12]);
});

test("impact and sink use distinct feedback cues", () => {
  const tones = [];
  const vibrations = [];
  const effects = createEffects({
    tone: (...args) => tones.push(args),
    vibrate: (pattern) => vibrations.push(pattern),
  });

  effects.playImpact(0.8);
  effects.playSink();

  assert.equal(tones.length, 2);
  assert.notEqual(tones[0][0], tones[1][0]);
  assert.deepEqual(vibrations, [12, [18, 35, 28]]);
});
