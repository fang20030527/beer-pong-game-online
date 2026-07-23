const games = [
  { slug: "trick-shot", title: "Trick Shot", category: "Skill", art: "angle" },
  { slug: "cup-stack", title: "Cup Stack", category: "Speed", art: "stack" },
  { slug: "table-champ", title: "Table Champ", category: "Arcade", art: "table" },
  { slug: "party-darts", title: "Party Darts", category: "Precision", art: "target" },
  { slug: "ball-toss", title: "Ball Toss", category: "Casual", art: "toss" },
  { slug: "bar-arcade", title: "Bar Arcade", category: "Collection", art: "cabinet" },
].map((game) => Object.freeze(game));

export const RECOMMENDED_GAMES = Object.freeze(games);

export function getGameBySlug(slug) {
  return RECOMMENDED_GAMES.find((game) => game.slug === slug);
}
