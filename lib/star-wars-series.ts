import type { TitleSeries } from "@/lib/movie-series";

const STAR_WARS = "Star Wars";
// In episode order. TMDB's titles number only the first three.
const EPISODES = [
  /\bphantom menace\b/i,
  /\battack of the clones\b/i,
  /\brevenge of the sith\b/i,
  /^star wars$|\ba new hope\b/i,
  /\bempire strikes back\b/i,
  /\breturn of the jedi\b/i,
  /\bforce awakens\b/i,
  /\blast jedi\b/i,
  /\brise of skywalker\b/i,
];
// "Rogue One: A Star Wars Story" and "Solo: A Star Wars Story".
const SPIN_OFF_TITLE = /: a star wars story$/i;

/** Where a movie sits among the Star Wars films, or null when it isn't one. */
export function automaticStarWarsSeries(item: { title: string; seriesName: string | null }): TitleSeries | null {
  if (SPIN_OFF_TITLE.test(item.title)) return { name: STAR_WARS, followsMainFilms: true };
  if (item.seriesName !== STAR_WARS) return null;

  const index = EPISODES.findIndex((title) => title.test(item.title));
  return { name: STAR_WARS, followsMainFilms: false, order: index === -1 ? undefined : index + 1 };
}
