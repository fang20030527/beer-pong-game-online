import { GAME_CONFIG } from "./config.js";

function isInsideCup(ball, cup) {
  return Math.hypot(ball.x - cup.x, ball.z - cup.z)
    <= (cup.innerRadius ?? GAME_CONFIG.sink.innerRadius);
}

export function createSinkTracker(
  cups,
  { dwellMs = GAME_CONFIG.sink.dwellMs } = {},
) {
  const initialCupIds = cups.map((cup) => cup.id);
  let activeCupIds = new Set(initialCupIds);
  let previousBall = null;
  let candidates = new Map();

  function sample(ball, nowMs) {
    for (const cup of cups) {
      if (!activeCupIds.has(cup.id)) continue;
      const inside = isInsideCup(ball, cup);
      const belowRim = ball.y < cup.y;
      const crossedDownward = previousBall
        && previousBall.y >= cup.y
        && belowRim
        && inside
        && ball.velocityY < 0;

      if (crossedDownward && !candidates.has(cup.id)) {
        candidates.set(cup.id, nowMs);
      }

      if (!candidates.has(cup.id)) continue;

      if (!inside || !belowRim) {
        candidates.delete(cup.id);
        continue;
      }

      if (nowMs - candidates.get(cup.id) >= dwellMs) {
        candidates.delete(cup.id);
        previousBall = ball;
        return cup.id;
      }
    }

    previousBall = ball;
    return null;
  }

  return {
    sample,
    removeCup(cupId) {
      activeCupIds.delete(cupId);
      candidates.delete(cupId);
    },
    reset() {
      activeCupIds = new Set(initialCupIds);
      previousBall = null;
      candidates = new Map();
    },
  };
}
