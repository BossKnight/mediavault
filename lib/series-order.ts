import type { MovieSeries } from "@/lib/movie-series";
import { sortByTitle, type TitleSortable } from "@/lib/title-order";

export interface SeriesSortable extends TitleSortable {
  releaseDate: Date | null;
  series: MovieSeries | null;
  // The place the user gave it among the series' films on the list, from 1.
  seriesPosition: number | null;
}

/** Main films, then those that follow them, each by release date; then the places the user chose. */
function orderSeries<Entry extends SeriesSortable>(films: Entry[]): Entry[] {
  const releasedAt = ({ releaseDate }: Entry) => releaseDate?.getTime() ?? Number.POSITIVE_INFINITY;
  const byRelease = (a: Entry, b: Entry) =>
    Number(a.series?.followsMainFilms) - Number(b.series?.followsMainFilms) ||
    (releasedAt(a) === releasedAt(b) ? 0 : releasedAt(a) - releasedAt(b));

  const titled = sortByTitle(films);
  const ordered = titled.filter((film) => film.seriesPosition === null).sort(byRelease);
  const placed = titled
    .filter((film) => film.seriesPosition !== null)
    .sort((a, b) => a.seriesPosition! - b.seriesPosition!);
  for (const film of placed) ordered.splice(film.seriesPosition! - 1, 0, film);
  return ordered;
}

/**
 * Sorts movies from A to Z with each series kept together, in series order, at
 * the place of its first film. A film alone from its series keeps its own place.
 */
export function sortBySeries<Entry extends SeriesSortable>(entries: Entry[]): Entry[] {
  const filmsBySeries = new Map<string, Entry[]>();
  for (const entry of entries) {
    const key = entry.series ? `series:${entry.series.name.toLowerCase()}` : `film:${entry.id}`;
    const films = filmsBySeries.get(key);
    if (films) films.push(entry);
    else filmsBySeries.set(key, [entry]);
  }

  const filmsByFirstId = new Map(
    [...filmsBySeries.values()].map(orderSeries).map((films) => [films[0]!.id, films]),
  );
  const firstFilms = [...filmsByFirstId.values()].map((films) => films[0]!);
  return sortByTitle(firstFilms).flatMap(({ id }) => filmsByFirstId.get(id)!);
}
