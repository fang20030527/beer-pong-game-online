const ROW_COUNTS = Object.freeze([1, 2, 3, 4]);

export function createRackPositions({
  centerZ = -0.82,
  spacingX = 0.105,
  spacingZ = 0.092,
  y = 0.79,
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
