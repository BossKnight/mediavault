import { comparableTitle } from "@/lib/comparable-title";
import type { TitleSeries } from "@/lib/movie-series";
import { sortByTitle, type TitleSortable } from "@/lib/title-order";

export interface SeriesSortable extends TitleSortable {
  releaseDate: Date | null;
  // When a game first came out, if this is a later port or remaster.
  originalReleaseDate?: Date | null;
  series: TitleSeries | null;
  // The place the user gave it among the series' films on the list, from 1.
  seriesPosition: number | null;
  // Its place in the whole list's order, when only some of its series is being sorted.
  placeInSeries?: number;
}

const timeOf = (date: Date | null) => date?.getTime() ?? Number.MAX_SAFE_INTEGER;
const releasedAt = ({ originalReleaseDate, releaseDate }: SeriesSortable) => timeOf(originalReleaseDate ?? releaseDate);
const storyOrder = ({ series }: SeriesSortable) => series?.order ?? Number.MAX_SAFE_INTEGER;
const versionOf = ({ series }: SeriesSortable) => series?.version ?? "";

/**
 * Main films, then those that follow them, each by release date. Remakes and
 * later versions of the series come after all of those, then the places the
 * user chose apply.
 */
function orderSeries<Entry extends SeriesSortable>(films: Entry[]): Entry[] {
  // Set by withPlacesInSeries. A film that has since left the list has none, so the usual order applies.
  if (films.every(({ placeInSeries }) => placeInSeries !== undefined)) {
    return [...films].sort((a, b) => a.placeInSeries! - b.placeInSeries!);
  }
  const versionStarts = new Map<string, number>();
  for (const film of films) {
    const version = versionOf(film);
    versionStarts.set(version, Math.min(versionStarts.get(version) ?? Infinity, releasedAt(film)));
  }
  const byRelease = (a: Entry, b: Entry) =>
    Number(a.series?.isRemake ?? false) - Number(b.series?.isRemake ?? false) ||
    versionStarts.get(versionOf(a))! - versionStarts.get(versionOf(b))! ||
    versionOf(a).localeCompare(versionOf(b)) ||
    Number(a.series?.followsMainFilms) - Number(b.series?.followsMainFilms) ||
    storyOrder(a) - storyOrder(b) ||
    releasedAt(a) - releasedAt(b) ||
    timeOf(a.releaseDate) - timeOf(b.releaseDate);

  const titled = sortByTitle(films);
  const ordered = titled.filter((film) => film.seriesPosition === null).sort(byRelease);
  // Lowest place first, so adding a later one doesn't move those before it.
  const placed = titled
    .filter((film) => film.seriesPosition !== null)
    .sort((a, b) => a.seriesPosition! - b.seriesPosition!);
  for (const film of placed) ordered.splice(film.seriesPosition! - 1, 0, film);
  return ordered;
}

/** Names that differ only in case, articles or punctuation are one series. */
function seriesKey({ id, series }: SeriesSortable): string {
  return series ? `series:${comparableTitle(series.name) || series.name}` : `film:${id}`;
}

/** The entries that share one place in the title sort, and the title that decides it. */
export interface TitlePlace<Entry> {
  title: string;
  entries: Entry[];
}

/**
 * Sorts titles from A to Z with each series kept together, in series order, at
 * the place of its first film. A film alone from its series keeps its own place.
 * Stand-up shows go to their comic's name instead.
 */
export function placeBySeries<Entry extends SeriesSortable>(entries: Entry[]): TitlePlace<Entry>[] {
  const filmsBySeries = new Map<string, Entry[]>();
  for (const entry of entries) {
    const key = seriesKey(entry);
    const films = filmsBySeries.get(key);
    if (films) films.push(entry);
    else filmsBySeries.set(key, [entry]);
  }

  const filmsByFirstId = new Map(
    [...filmsBySeries.values()].map(orderSeries).map((films) => [films[0]!.id, films]),
  );
  const places = [...filmsByFirstId.values()].map((films) => {
    const filedUnder = films.find(({ series }) => series?.filedUnder)?.series?.filedUnder;
    return filedUnder ? { id: films[0]!.id, title: filedUnder } : films[0]!;
  });
  return sortByTitle<TitleSortable>(places).map(({ id, title }) => ({ title, entries: filmsByFirstId.get(id)! }));
}

/** The same order as `placeBySeries`, as one list. */
export function sortBySeries<Entry extends SeriesSortable>(entries: Entry[]): Entry[] {
  return placeBySeries(entries).flatMap((place) => place.entries);
}

/** Part of a list whose series keep the order they have in the whole list. */
export function withPlacesInSeries<Entry extends SeriesSortable>(part: Entry[], whole: Entry[]): Entry[] {
  const places = new Map(sortBySeries(whole).map(({ id }, place) => [id, place]));
  return part.map((entry) => ({ ...entry, placeInSeries: places.get(entry.id) }));
}
