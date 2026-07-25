import assert from "node:assert/strict";
import test from "node:test";
import {
  QUALITY,
  nextQuality,
  selectInitialQuality,
} from "../assets/js/game/quality.js";

test("mobile starts with a capped medium profile", () => {
  const quality = selectInitialQuality({
    mobile: true,
    devicePixelRatio: 3,
  });

  assert.equal(quality, QUALITY.MEDIUM);
  assert.equal(quality.pixelRatio, 1.25);
  assert.equal(quality.shadows, false);
});

test("sustained slow frames degrade exactly one level", () => {
  assert.equal(nextQuality(QUALITY.HIGH, 24), QUALITY.MEDIUM);
  assert.equal(nextQuality(QUALITY.MEDIUM, 24), QUALITY.LOW);
  assert.equal(nextQuality(QUALITY.LOW, 24), QUALITY.LOW);
});

test("healthy frames never increase quality automatically", () => {
  assert.equal(nextQuality(QUALITY.MEDIUM, 14), QUALITY.MEDIUM);
});
