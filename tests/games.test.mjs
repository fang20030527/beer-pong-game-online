import assert from "node:assert/strict";
import test from "node:test";
import { RECOMMENDED_GAMES, getGameBySlug } from "../assets/js/games.js";

test("catalog has six unique, immutable cards", () => {
  assert.equal(RECOMMENDED_GAMES.length, 6);
  assert.equal(new Set(RECOMMENDED_GAMES.map(({ slug }) => slug)).size, 6);
  assert.ok(Object.isFrozen(RECOMMENDED_GAMES));
  assert.ok(RECOMMENDED_GAMES.every(Object.isFrozen));
});

test("slug lookup returns a known game and rejects an unknown slug", () => {
  assert.equal(getGameBySlug("trick-shot").title, "Trick Shot");
  assert.equal(getGameBySlug("missing"), undefined);
});
