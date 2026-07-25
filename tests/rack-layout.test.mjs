import assert from "node:assert/strict";
import test from "node:test";
import { createRackPositions } from "../assets/js/game/rack-layout.js";

test("the rack contains ten cups in four centered rows", () => {
  const rack = createRackPositions();

  assert.equal(rack.length, 10);
  assert.deepEqual(
    [1, 2, 3, 4].map(
      (row) => rack.filter((cup) => cup.row === row).length,
    ),
    [1, 2, 3, 4],
  );

  for (const row of [1, 2, 3, 4]) {
    const cups = rack.filter((cup) => cup.row === row);
    const center = cups.reduce((sum, cup) => sum + cup.x, 0) / cups.length;
    assert.ok(Math.abs(center) < 1e-9);
  }
});
