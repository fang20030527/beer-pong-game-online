import assert from "node:assert/strict";
import test from "node:test";
import { GAME_CONFIG } from "../assets/js/game/config.js";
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

  const lastRow = rack.filter((cup) => cup.row === 4);
  assert.equal(lastRow[1].x - lastRow[0].x, 0.125);
  assert.ok(
    lastRow.at(-1).x + GAME_CONFIG.cup.outerRadius < 0.62,
    "the enlarged rack must remain on the table",
  );
});
