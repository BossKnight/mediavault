import { comparableTitle } from "@/lib/comparable-title";

interface IgdbCollection {
  name: string;
}

interface IgdbRelative {
  first_release_date?: number;
  game_type?: number;
  collections?: IgdbCollection[];
}

/** What IGDB says about a game's series, and the game it's a new edition of. */
export interface IgdbSeriesRecord extends IgdbRelative {
  parent_game?: IgdbRelative;
  version_parent?: IgdbRelative;
}

export interface GameSeries {
  // Ends with "(Remake)" for a remake, and is empty for a game without a series.
  seriesName: string;
  // When an earlier edition of the game first came out, or null when this is the first.
  originalReleaseDate: string | null;
}

export const SERIES_FIELDS = [
  "first_release_date",
  "game_type",
  "collections.name",
  ...["parent_game", "version_parent"].flatMap((relative) => [
    `${relative}.first_release_date`,
    `${relative}.game_type`,
    `${relative}.collections.name`,
  ]),
];

const REMAKE = 8;
// Remasters, expanded games and ports: the same game again. A bundle keeps its own date.
const NEW_EDITIONS = [9, 10, 11];

const REMAKE_SERIES = /\sremake$/i;
const NUMBERED_ENTRY = /^(?:\d+|[ivx]+)\b/;
// Lines of their own that would otherwise read as a numbered game.
const LINES_LIKE_NUMBERS = ["mega man x"];
// Groups IGDB makes within a main series that aren't a line of their own.
const PARTS_OF_SERIES: Record<string, string[]> = {
  "super mario": ["mario bros", "super mario bros", "super mario world", "super mario 3d"],
};

// Labels that publish unrelated games.
const LABELS = ["playlink", "adult swim", "mtv", "nintendo sports"];

/**
 * Whether a group only divides up another one on the list: "Final Fantasy VII" is
 * one numbered game, and "The Legend of Zelda: Ocarina of Time" one story.
 */
function isPartOf(group: IgdbCollection, series: IgdbCollection): boolean {
  const [name, whole] = [comparableTitle(group.name), comparableTitle(series.name)];
  if (PARTS_OF_SERIES[whole]?.includes(name)) return true;
  if (group.name.startsWith(`${series.name}: `)) return true;
  if (LINES_LIKE_NUMBERS.includes(name)) return false;
  return name.startsWith(`${whole} `) && NUMBERED_ENTRY.test(name.slice(whole.length + 1));
}

/** Where a series' name ends in a title, by whole words, or -1. */
function endInTitle({ name }: IgdbCollection, title: string): number {
  const words = comparableTitle(name);
  const start = ` ${comparableTitle(title)} `.indexOf(` ${words} `);
  return words && start >= 0 ? start + words.length : -1;
}

/**
 * The series to sort a game with. IGDB lists a game under its main series and any
 * spin-off line, such as "Dragon Quest" and "Dragon Quest Builders". The line has
 * the fuller name, so of those in the title it's the one that ends last.
 */
export function pickSeries(collections: IgdbCollection[], title: string): string {
  const series = collections.filter(
    (group) => !LABELS.includes(comparableTitle(group.name)) && !collections.some((other) => isPartOf(group, other)),
  );
  const [closest] = series.toSorted(
    (a, b) => endInTitle(b, title) - endInTitle(a, title) || b.name.length - a.name.length,
  );
  return closest?.name ?? "";
}

/** IGDB dates are in seconds. Returns "2003-07-24". */
export const toIsoDate = (seconds: number | undefined) =>
  seconds === undefined ? null : new Date(seconds * 1000).toISOString().slice(0, 10);

const earliest = (dates: (number | undefined)[]) => {
  const known = dates.filter((date) => date !== undefined);
  return known.length > 0 ? Math.min(...known) : undefined;
};

const yearOf = (seconds: number | undefined) =>
  seconds === undefined ? null : new Date(seconds * 1000).getUTCFullYear();

/**
 * A game's series and first release. `year` is when the wanted game came out, for one matched by
 * title: a record from later years is another version, so its remake label and date don't apply.
 */
export function readGameSeries(game: IgdbSeriesRecord, title: string, year: number | null = null): GameSeries {
  const isNewEdition = Boolean(game.version_parent) || NEW_EDITIONS.includes(game.game_type ?? 0);
  const original = isNewEdition ? (game.version_parent ?? game.parent_game) : undefined;
  const collections = game.collections?.length ? game.collections : (original?.collections ?? []);

  // A new edition of a remake is still one.
  const isRemake =
    game.game_type === REMAKE ||
    original?.game_type === REMAKE ||
    collections.some(({ name }) => REMAKE_SERIES.test(name));
  const name = pickSeries(collections, title);
  const firstReleased = earliest([game.first_release_date, original?.first_release_date]);
  // Regions and platforms can be a year apart.
  const isLaterVersion = year !== null && (yearOf(firstReleased) ?? year) > year + 1;
  if (isLaterVersion) return { seriesName: name, originalReleaseDate: null };

  return {
    seriesName: name && isRemake ? `${name} (Remake)` : name,
    originalReleaseDate: toIsoDate(firstReleased),
  };
}
