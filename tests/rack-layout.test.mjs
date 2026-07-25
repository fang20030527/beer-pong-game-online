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

  const rows = [1, 2, 3, 4].map(
    (row) => rack.filter((cup) => cup.row === row),
  );
  const lastRow = rows.at(-1);

  assert.ok(
    Math.abs(lastRow[1].x - lastRow[0].x - 0.150) < 1e-9,
  );
  assert.ok(
    Math.abs(rows[1][0].z - rows[0][0].z + 0.132) < 1e-9,
  );
  assert.ok(
    GAME_CONFIG.rack.spacingX
      > GAME_CONFIG.cup.outerRadius * 2,
    "adjacent rendered rims must not overlap",
  );
  assert.ok(
    lastRow.at(-1).x + GAME_CONFIG.cup.outerRadius < 0.62,
    "the rack must remain inside the table width",
  );
  assert.ok(
    lastRow[0].z - GAME_CONFIG.cup.outerRadius > -1.35,
    "the rack must remain inside the far table edge",
  );
});
