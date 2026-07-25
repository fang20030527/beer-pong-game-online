import { GAME_CONFIG } from "./config.js";

const ROW_COUNTS = Object.freeze([1, 2, 3, 4]);

export function createRackPositions({
  centerZ = GAME_CONFIG.rack.centerZ,
  spacingX = GAME_CONFIG.rack.spacingX,
  spacingZ = GAME_CONFIG.rack.spacingZ,
  y = GAME_CONFIG.rack.y,
} = {}) {
  const cups = [];

  for (let rowIndex = 0; rowIndex < ROW_COUNTS.length; rowIndex += 1) {
    const count = ROW_COUNTS[rowIndex];
    const row = rowIndex + 1;

    for (let column = 0; column < count; column += 1) {
      cups.push(Object.freeze({
        id: `cup-${cups.length}`,
        row,
        x: (column - (count - 1) / 2) * spacingX,
        y,
        z: centerZ - rowIndex * spacingZ,
      }));
    }
  }

  return Object.freeze(cups);
}
