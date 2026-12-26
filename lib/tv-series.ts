import { comparableTitle } from "@/lib/comparable-title";
import type { TitleSeries } from "@/lib/movie-series";

// TMDB groups movies into collections but not TV shows, so families whose
// shows have different titles are listed here.
const SHOW_FAMILIES: Record<string, string[]> = {
  "Teenage Mutant Ninja Turtles": [
    "Teenage Mutant Ninja Turtles",
    "Ninja Turtles: The Next Mutation",
    "Rise of the Teenage Mutant Ninja Turtles",
    "Tales of the Teenage Mutant Ninja Turtles",
  ],
  "Super Mario": [
    "The Super Mario Bros. Super Show!",
    "The Adventures of Super Mario Bros. 3",
    "Super Mario World",
  ],
};

const FAMILY_BY_TITLE = new Map(
  Object.entries(SHOW_FAMILIES).flatMap(([family, titles]) =>
    titles.map((title) => [comparableTitle(title), family] as const),
  ),
);

/** The family a show belongs to by itself, or null when it isn't a listed one. */
export function automaticShowSeries({ title }: { title: string }): TitleSeries | null {
  const family = FAMILY_BY_TITLE.get(comparableTitle(title));
  return family ? { name: family, followsMainFilms: false } : null;
}
