import { withoutYear } from "@/lib/comparable-title";
import { automaticBookSeries } from "@/lib/book-series";
import { automaticGodzillaSeries, typedGodzillaSeries } from "@/lib/godzilla-series";
import { knownGame, spinOffSeries } from "@/lib/game-series";
import { automaticStarWarsSeries } from "@/lib/star-wars-series";
import { automaticShowSeries } from "@/lib/tv-series";
import type { MediaType } from "@/types/media";

export interface TitleSeries {
  name: string;
  // True for spin-offs and crossovers, and for American Godzilla films.
  followsMainFilms: boolean;
  // Which telling of the series a film belongs to, when it isn't the one named
  // like the series. Each telling stays together, the earliest first.
  version?: string;
  // True for remakes and reboots, which go last even if the originals on the list are newer.
  isRemake?: boolean;
  // Its place in the story, for books, whose dates are only their edition's, and Star Wars.
  order?: number;
  // Its published number to show, naming the series that counts it: "Goosebumps #21".
  numberLabel?: string;
  // The name to alphabetize the group by, when it isn't its first title.
  filedUnder?: string;
}

// Where TMDB's grouping splits a series up, by its collection name in lower case.
const JOINED_COLLECTIONS: Record<string, TitleSeries> = {
  avp: { name: "Alien", followsMainFilms: true },
  prometheus: { name: "Alien", followsMainFilms: false },
  "alien: romulus": { name: "Alien", followsMainFilms: false },
  "the amazing spider-man": { name: "Spider-Man", followsMainFilms: false, version: "the amazing spider-man" },
  "the dark knight": { name: "Batman", followsMainFilms: false, version: "the dark knight" },
  "the batman": { name: "Batman", followsMainFilms: false, version: "the batman" },
};

// Films TMDB leaves out of their series' collection, by TMDB id.
const CLOVERFIELD: TitleSeries = { name: "Cloverfield", followsMainFilms: false };
const UNLISTED_FILMS: Record<string, TitleSeries> = {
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
function readSeriesName(seriesName: string): TitleSeries {
  return JOINED_COLLECTIONS[seriesName.trim().toLowerCase()] ?? readVersion(seriesName);
}

/** Reads the telling a series' name ends with, such as "(Remake)". */
function readVersion(seriesName: string): TitleSeries {
  const version = seriesName.trim().toLowerCase();
  const [, name, label] = seriesName.trim().match(VERSION_SUFFIX) ?? [];
  if (!name || !label) return { name: seriesName.trim(), followsMainFilms: false };
  if (SPIN_OFF_LABEL.test(label)) return { name, followsMainFilms: true };
  return { name, followsMainFilms: false, version, isRemake: REMAKE_LABEL.test(label) };
}

/** The series a movie, show, book or game belongs to by itself, before any correction by the user. */
export function automaticSeries(item: {
  source?: string;
  mediaType: MediaType;
  title: string;
  externalId: string;
  seriesName: string | null;
  creator?: string | null;
}): TitleSeries | null {
  if (item.mediaType === "BOOK") return automaticBookSeries(item);
  if (item.mediaType === "GAME") {
    const seriesName = knownGame(item)?.seriesName ?? item.seriesName;
    return spinOffSeries(seriesName || item.title) ?? (seriesName ? readVersion(seriesName) : null);
  }
  if (item.mediaType === "TV") return automaticShowSeries(item);
  if (item.mediaType !== "MOVIE") return null;
  const unlisted = UNLISTED_FILMS[item.externalId];
  if (unlisted) return unlisted;
  const godzilla = automaticGodzillaSeries(item);
  if (godzilla) return godzilla;
  const starWars = automaticStarWarsSeries(item);
  if (starWars) return starWars;
  return item.seriesName ? readSeriesName(item.seriesName) : null;
}

/**
 * The series to sort a movie, show, book or game under. One without a series, unless it is a book, counts as a
 * series of its own title, so an original and its remake meet. An empty override keeps it apart.
 */
export function effectiveSeries(
  item: Parameters<typeof automaticSeries>[0],
  seriesOverride: string | null,
): TitleSeries | null {
  if (seriesOverride === "") return null;
  if (item.mediaType === "BOOK") {
    return seriesOverride ? { name: seriesOverride, followsMainFilms: false } : automaticSeries(item);
  }
  if (item.mediaType === "GAME") {
    if (seriesOverride) return spinOffSeries(seriesOverride) ?? readVersion(seriesOverride);
    return automaticSeries(item) ?? { name: withoutYear(item.title), followsMainFilms: false };
  }
  if (item.mediaType === "TV") {
    if (seriesOverride) return { name: seriesOverride, followsMainFilms: false };
    return automaticSeries(item) ?? { name: item.title, followsMainFilms: false };
  }
  if (item.mediaType !== "MOVIE") return null;
  if (seriesOverride) return typedGodzillaSeries(seriesOverride) ?? readSeriesName(seriesOverride);
  return automaticSeries(item) ?? { name: item.title, followsMainFilms: false, version: `film ${item.externalId}` };
}
