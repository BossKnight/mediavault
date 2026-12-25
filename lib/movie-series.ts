import { automaticGodzillaSeries, typedGodzillaSeries } from "@/lib/godzilla-series";
import type { MediaType } from "@/types/media";

export interface MovieSeries {
  name: string;
  // True for spin-offs and crossovers, and for American Godzilla films.
  followsMainFilms: boolean;
  // Which telling of the series a film belongs to, when it isn't the one named
  // like the series. Each telling stays together, the earliest first.
  version?: string;
  // True for remakes and reboots, which go last even if the originals on the list are newer.
  isRemake?: boolean;
}

// Where TMDB's grouping splits a series up, by its collection name in lower case.
const JOINED_COLLECTIONS: Record<string, MovieSeries> = {
  avp: { name: "Alien", followsMainFilms: true },
  prometheus: { name: "Alien", followsMainFilms: false },
  "alien: romulus": { name: "Alien", followsMainFilms: false },
  "the amazing spider-man": { name: "Spider-Man", followsMainFilms: false, version: "the amazing spider-man" },
  "the dark knight": { name: "Batman", followsMainFilms: false, version: "the dark knight" },
  "the batman": { name: "Batman", followsMainFilms: false, version: "the batman" },
  "homeward bound": {
    name: "The Incredible Journey",
    followsMainFilms: false,
    version: "homeward bound",
    isRemake: true,
  },
};

// Films TMDB leaves out of their series' collection, by TMDB id.
const CLOVERFIELD: MovieSeries = { name: "Cloverfield", followsMainFilms: false };
const UNLISTED_FILMS: Record<string, MovieSeries> = {
  "7191": CLOVERFIELD, // Cloverfield
  "333371": CLOVERFIELD, // 10 Cloverfield Lane
  "384521": CLOVERFIELD, // The Cloverfield Paradox
  // Pokémon the Movie: Mewtwo Strikes Back - Evolution
  "571891": { name: "Pokémon", followsMainFilms: false, version: "571891", isRemake: true },
};

// "Evil Dead (Reboot)", "The Mummy (Universal)" and "Spider-Man (MCU)" are tellings of one series.
const VERSION_SUFFIX = /^(.+?)\s*\(([^()]+)\)$/;
const SPIN_OFF_LABEL = /^spin-offs?$/i;
const REMAKE_LABEL = /^(?:reboot|remake)$/i;

/** TMDB's collection name without the word itself: "Alien Collection" is "Alien". */
export function collectionSeriesName(collectionName: string | null | undefined): string {
  return collectionName?.trim().replace(/\s+collection$/i, "") ?? "";
}

/** Reads a collection's name, or a series typed by hand in the same form. */
function readSeriesName(seriesName: string): MovieSeries {
  const version = seriesName.trim().toLowerCase();
  const joined = JOINED_COLLECTIONS[version];
  if (joined) return joined;

  const [, name, label] = seriesName.trim().match(VERSION_SUFFIX) ?? [];
  if (!name || !label) return { name: seriesName.trim(), followsMainFilms: false };
  if (SPIN_OFF_LABEL.test(label)) return { name, followsMainFilms: true };
  return { name, followsMainFilms: false, version, isRemake: REMAKE_LABEL.test(label) };
}

/** The series a movie belongs to by itself, before any correction by the user. */
export function automaticSeries(item: {
  mediaType: MediaType;
  title: string;
  externalId: string;
  seriesName: string | null;
}): MovieSeries | null {
  if (item.mediaType !== "MOVIE") return null;
  const unlisted = UNLISTED_FILMS[item.externalId];
  if (unlisted) return unlisted;
  const godzilla = automaticGodzillaSeries(item);
  if (godzilla) return godzilla;
  return item.seriesName ? readSeriesName(item.seriesName) : null;
}

/**
 * The series to sort a movie under. A movie without one counts as a series of
 * its own title, so an original and its remake meet. An empty override keeps it apart.
 */
export function effectiveSeries(
  item: Parameters<typeof automaticSeries>[0],
  seriesOverride: string | null,
): MovieSeries | null {
  if (item.mediaType !== "MOVIE" || seriesOverride === "") return null;
  if (seriesOverride) return typedGodzillaSeries(seriesOverride) ?? readSeriesName(seriesOverride);
  return automaticSeries(item) ?? { name: item.title, followsMainFilms: false, version: `film ${item.externalId}` };
}
