// IGDB's names for genres that RAWG, where most games' genres come from, calls something else.
const RAWG_NAMES: Record<string, string> = {
  "Role-playing (RPG)": "RPG",
  Platform: "Platformer",
  Simulator: "Simulation",
  Sport: "Sports",
  Pinball: "Arcade",
  "Card & Board Game": "Board Games",
  "Hack and slash/Beat 'em up": "Action",
  "Point-and-click": "Adventure",
  "Real Time Strategy (RTS)": "Strategy",
  "Turn-based strategy (TBS)": "Strategy",
  Tactical: "Strategy",
  MOBA: "Strategy",
  "Quiz/Trivia": "Trivia",
};

/** IGDB's genres under the names the rest of the games use, so that filtering by genre finds them together. */
export function toGameGenres(names: string[]): string[] {
  return [...new Set(names.map((name) => RAWG_NAMES[name] ?? name))];
}
